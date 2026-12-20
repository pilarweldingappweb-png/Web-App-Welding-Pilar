import { join } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "./base";
import { clienteAdmin } from "../rls/ayuda";
import { DUENIO, EMPLEADO, entrar, entrarYCrearClave, escribirNumero } from "./ayuda";
import { GLO, TUBO } from "./rutas";

/**
 * Auditoría de accesibilidad con el motor de AccessLint (@accesslint/core, WCAG 2.2 A y AA) contra el
 * servidor local, nunca producción (CLAUDE.md › Auditorías). Todas las pantallas, como dueño y como
 * empleado, a 375 × 667 y 390 × 844 (celu) y 1280 × 800 (compu), y a 375 con "Letra grande".
 * Falla si hay alguna violación crítica o seria; las de menor gravedad quedan en el informe JSON.
 * Lo de prueba (un cliente y un tubo para llegar a la firma y a "Listo") lleva MARCA y se borra al final.
 */

const motor = join(process.cwd(), "node_modules/@accesslint/core/dist/index.iife.js");
const admin = clienteAdmin();
const OXIGENO = "00000000-0000-4000-a000-000000000005";
const s = String(Date.now()).slice(-6);
const MARCA = `A11Y ${s}`;
// Prefijo y lugar propios: 96/97/98 y Ruta 8 km 50 son de operación y flujo, que corren a la vez.
const NUMERO = `94${s}1`;
const CODIGO = `P${NUMERO}WP`;
let clienteId = "";
let tuboId = "";

type Violacion = { ruleId: string; impact: string; message: string; selector: string };
type Hallazgo = Violacion & { pantalla: string; usuario: string; medida: string };
const hallazgos: Hallazgo[] = [];

test.describe.configure({ mode: "serial" });
test.setTimeout(600_000);

test.beforeAll(async () => {
  const { data: c, error } = await admin.from("clientes").insert({ nombre: `Cliente ${MARCA}`, direccion: "Ruta 6 km 12", lat: -34.62, lng: -58.73 }).select("id").single();
  if (error) throw error;
  clienteId = c.id;
  const { data: t, error: e } = await admin
    .from("tubos")
    .insert({ codigo: CODIGO, numero_grabado: NUMERO, gas_id: OXIGENO, capacidad: "6 m³", estado: "galpon_lleno", ph_ultima: "2025-06-01" })
    .select("id")
    .single();
  if (e) throw e;
  tuboId = t.id;
});

test.afterAll(async () => {
  const { data: visitas } = await admin.from("visitas").select("id, firma_path").eq("cliente_id", clienteId);
  const ids = (visitas ?? []).map((v) => v.id);
  const { data: remitos } = await admin.from("remitos").select("id, pdf_path").in("visita_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  const firmas = (visitas ?? []).flatMap((v) => (v.firma_path ? [v.firma_path] : []));
  const pdfs = (remitos ?? []).flatMap((r) => (r.pdf_path ? [r.pdf_path] : []));
  if (firmas.length) await admin.storage.from("firmas").remove(firmas);
  if (pdfs.length) await admin.storage.from("remitos").remove(pdfs);
  const rids = (remitos ?? []).map((r) => r.id);
  if (rids.length) {
    await admin.from("remito_items").delete().in("remito_id", rids);
    await admin.from("remitos").delete().in("id", rids);
  }
  // Solo el tubo y el cliente de esta prueba (MARCA): sus movimientos de prueba se van con ellos.
  const pasos = [
    () => admin.from("remito_items").delete().eq("tubo_id", tuboId),
    () => admin.from("estadias").delete().eq("tubo_id", tuboId),
    () => admin.from("movimientos").delete().eq("tubo_id", tuboId),
    () => admin.from("tubos").delete().eq("id", tuboId),
    () => admin.from("visitas").delete().eq("cliente_id", clienteId),
    () => admin.from("clientes_alquiler_hist").delete().eq("cliente_id", clienteId),
    () => admin.from("clientes").delete().eq("id", clienteId),
  ];
  for (const paso of pasos) {
    const { error } = await paso();
    if (error) throw new Error(`Limpieza de ${MARCA}: ${error.message}`);
  }
  const { count } = await admin.from("clientes").select("id", { count: "exact", head: true }).ilike("nombre", `%${MARCA}%`);
  expect(count).toBe(0);
});

async function auditar(page: Page, pantalla: string, usuario: string) {
  await page.waitForLoadState("networkidle").catch(() => undefined);
  // Sin esqueletos de carga a la vista.
  await expect(page.getByRole("status", { name: "Cargando" })).toHaveCount(0, { timeout: 20_000 }).catch(() => undefined);
  // Que terminen las animaciones finitas (la hoja que sube, el tilde): a mitad de camino el contraste da mal.
  await page
    .waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity), undefined, { timeout: 5_000 })
    .catch(() => undefined);
  if (!(await page.evaluate(() => "AccessLint" in window))) await page.addScriptTag({ path: motor });
  const violaciones = await page.evaluate(() => {
    const w = window as unknown as {
      AccessLint: { runAudit: (d: Document) => { violations: { ruleId: string; impact: string; message: string; selector: string }[] } };
    };
    return (
      w.AccessLint.runAudit(document)
        .violations // Un control desactivado no tiene que cumplir el contraste (WCAG 1.4.3, "componentes inactivos").
        .filter((v) => !(v.ruleId.endsWith("color-contrast") && document.querySelector(v.selector)?.closest(":disabled, [aria-disabled='true']")))
        .map((v) => ({ ruleId: v.ruleId, impact: v.impact, message: v.message, selector: v.selector }))
    );
  });
  const v = page.viewportSize();
  const letra = await page.evaluate(() => document.documentElement.dataset.letra ?? "");
  const medida = `${v?.width}×${v?.height}${letra ? " letra grande" : ""}`;
  // El mapa (Leaflet) es de terceros: su lienzo se excluye, como en axe.
  for (const x of violaciones.filter((x) => !x.selector.includes("leaflet"))) hallazgos.push({ ...x, pantalla, usuario, medida });
}

async function ir(page: Page, ruta: string, pantalla: string, usuario: string) {
  await page.goto(ruta);
  // El empleado no entra a lo del dueño: si lo mandan a otra pantalla, no se audita como esa.
  if (new URL(page.url()).pathname !== new URL(ruta, "http://x").pathname) return;
  await auditar(page, pantalla, usuario);
}

const PANTALLAS: [string, string][] = [
  ["/", "Inicio"],
  ["/tubos", "Tubos"],
  [`/tubos/${TUBO}`, "Hoja de vida"],
  [`/tubos/${TUBO}/accion`, "¿Qué hacés con este tubo?"],
  [`/visita/cliente?tubo=${TUBO}`, "Elegir cliente"],
  ["/clientes", "Clientes"],
  [`/clientes/${GLO}`, "Ficha del cliente · Tubos"],
  [`/clientes/${GLO}?ver=cuenta`, "Ficha del cliente · Cuenta corriente"],
  ["/clientes/nuevo", "Cliente nuevo"],
  ["/clientes/importar", "Cargar varios"],
  [`/clientes/${GLO}/factura`, "Cargar factura"],
  [`/clientes/${GLO}/pago`, "Cargar pago"],
  ["/cobros", "Cobros · Este mes"],
  ["/cobros?ver=deben", "Cobros · Te deben"],
  ["/cobros?ver=confirmar", "Cobros · A confirmar"],
  ["/avisos", "Avisos"],
  ["/mapa?ver=recorrido", "Recorrido"],
  ["/mapa", "Mapa"],
  ["/tandas", "Tandas"],
  ["/camion", "Camión"],
  ["/configuracion", "Configuración"],
  ["/configuracion/negocio", "Configuración · Tu negocio"],
  ["/configuracion/precios", "Configuración · Precios"],
  ["/configuracion/alquiler", "Configuración · Alquiler"],
  ["/configuracion/gases", "Configuración · Tipos de gas"],
  ["/configuracion/avisos", "Configuración · Avisos"],
  ["/configuracion/usuarios", "Configuración · Usuarios"],
];

async function barrer(page: Page, usuario: string, medidas: { width: number; height: number; letra?: boolean }[]) {
  for (const m of medidas) {
    await page.setViewportSize({ width: m.width, height: m.height });
    await page.evaluate((g) => (g ? localStorage.setItem("wp-letra", "grande") : localStorage.removeItem("wp-letra")), Boolean(m.letra));
    for (const [ruta, nombre] of PANTALLAS) await ir(page, ruta, nombre, usuario);
    // Escanear, con el teclado numérico abierto.
    await ir(page, "/escanear", "Escanear", usuario);
    await page.getByRole("button", { name: /escribir el número grabado/i }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await auditar(page, "Escanear · teclado numérico", usuario);
    // Con un número escrito, "Buscar tubo" se activa.
    await page.getByRole("dialog").getByRole("button", { name: "1", exact: true }).click();
    await auditar(page, "Escanear · teclado numérico con un número", usuario);
    // Agregar parada (hoja abierta).
    await page.goto("/recorrido");
    const agregar = page.getByRole("button", { name: "Agregar parada" });
    if (await agregar.isVisible().catch(() => false)) {
      await agregar.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await auditar(page, "Agregar parada", usuario);
    }
  }
}

function medidasDe(isMobile: boolean) {
  return isMobile
    ? [{ width: 375, height: 667 }, { width: 390, height: 844 }, { width: 375, height: 667, letra: true }]
    : [{ width: 1280, height: 800 }];
}

test("AccessLint · login, clave y pantalla de error", async ({ page, isMobile }) => {
  for (const m of medidasDe(isMobile)) {
    await page.setViewportSize({ width: m.width, height: m.height });
    await page.goto("/login");
    await page.evaluate((g) => (g ? localStorage.setItem("wp-letra", "grande") : localStorage.removeItem("wp-letra")), Boolean(m.letra));
    await page.reload();
    await auditar(page, "Login", "sin sesión");
  }
  await entrar(page, DUENIO.usuario, DUENIO.contrasena());
  for (const m of medidasDe(isMobile)) {
    await page.setViewportSize({ width: m.width, height: m.height });
    await page.evaluate((g) => (g ? localStorage.setItem("wp-letra", "grande") : localStorage.removeItem("wp-letra")), Boolean(m.letra));
    await page.reload();
    await auditar(page, "Clave", "dueño");
  }
  for (const m of medidasDe(isMobile)) {
    await page.setViewportSize({ width: m.width, height: m.height });
    await page.goto("/dev/ui");
    await page.getByRole("button", { name: "Probar la pantalla de error" }).click();
    await expect(page.getByRole("heading", { name: "Algo no anduvo" })).toBeVisible();
    await auditar(page, "Pantalla de error", "sin sesión");
  }
});

test("AccessLint · todas las pantallas del dueño", async ({ page, isMobile }) => {
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  await barrer(page, "dueño", medidasDe(isMobile));
});

test("AccessLint · todas las pantallas del empleado", async ({ page, isMobile }) => {
  await entrarYCrearClave(page, EMPLEADO.usuario, EMPLEADO.contrasena(), "2468");
  await barrer(page, "empleado", medidasDe(isMobile));
});

test("AccessLint · visita, firma y Listo", async ({ page, context, isMobile }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: -34.6201, longitude: -58.7301, accuracy: 12 });
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  await page.goto("/escanear");
  await escribirNumero(page, NUMERO);
  await page.getByRole("button", { name: /Lo dejo en un cliente/ }).click();
  await expect(page.getByRole("heading", { name: "¿Dónde lo dejás?" })).toBeVisible();
  await page.getByRole("button", { name: "Sí, es acá" }).click();
  await expect(page.locator("[data-contador-visita]")).toContainText("1 tubo");
  await auditar(page, "Escanear en modo visita", "dueño");
  const visita = `/visita/${new URL(page.url()).searchParams.get("visita")}`;
  for (const m of medidasDe(isMobile)) {
    await page.setViewportSize({ width: m.width, height: m.height });
    await page.evaluate((g) => (g ? localStorage.setItem("wp-letra", "grande") : localStorage.removeItem("wp-letra")), Boolean(m.letra));
    await page.goto(visita);
    await auditar(page, "Visita", "dueño");
    await page.goto(`${visita}/firma`);
    await expect(page.getByRole("list", { name: "Pasos para cerrar la entrega" })).toBeVisible();
    await auditar(page, "Firma", "dueño");
  }
  const lienzo = page.locator("canvas").first();
  const caja = await lienzo.boundingBox();
  if (!caja) throw new Error("Sin lienzo de firma");
  await page.mouse.move(caja.x + 30, caja.y + 40);
  await page.mouse.down();
  await page.mouse.move(caja.x + 120, caja.y + 90, { steps: 8 });
  await page.mouse.up();
  await page.getByLabel("Nombre de quien recibe").fill("Juan Pérez");
  await page.getByRole("button", { name: "Guardar remito" }).click();
  await expect(page.getByRole("heading", { name: "Listo." })).toBeVisible({ timeout: 20_000 });
  const listo = page.url();
  for (const m of medidasDe(isMobile)) {
    await page.setViewportSize({ width: m.width, height: m.height });
    await page.evaluate((g) => (g ? localStorage.setItem("wp-letra", "grande") : localStorage.removeItem("wp-letra")), Boolean(m.letra));
    await page.goto(listo);
    await auditar(page, "Listo", "dueño");
  }
});

test("AccessLint · sin violaciones críticas ni serias", async ({}, info) => {
  mkdirSync("test-results/accesslint", { recursive: true });
  writeFileSync(`test-results/accesslint/${info.project.name}.json`, JSON.stringify(hallazgos, null, 2));
  const graves = hallazgos.filter((h) => h.impact === "critical" || h.impact === "serious");
  expect(graves.map((h) => `${h.usuario} · ${h.pantalla} · ${h.medida} · ${h.ruleId} · ${h.selector}`)).toEqual([]);
});

test("con el teclado, el primer Tab ofrece saltar al contenido (WCAG 2.4.1)", async ({ page, isMobile }) => {
  test.skip(isMobile, "Se usa con el teclado de la compu");
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  // Página recién cargada: el foco arranca en el principio del documento.
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await page.keyboard.press("Tab");
  const saltar = page.getByRole("link", { name: "Saltar al contenido" });
  await expect(saltar).toBeFocused();
  await expect(saltar).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator("#contenido")).toBeFocused();
});
