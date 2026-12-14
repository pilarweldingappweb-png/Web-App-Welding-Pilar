import { expect, test, type Page } from "@playwright/test";
import { hoyAr } from "@/lib/fechas";
import { sumarDias } from "@/lib/hoja-de-vida";
import { problemasDeIntegridad } from "../integridad";
import { borrarTandasDelTest, idsDeTandas } from "../limpieza";
import { clienteAdmin } from "../rls/ayuda";
import { DUENIO, EMPLEADO, entrarYCrearClave, escribirNumero } from "./ayuda";

/**
 * Recorrido completo con clicks (QA 14/12), como dueño y como empleado:
 * avisos, entrega y retiro con firma, prueba por vencer, tanda a prueba (sale y vuelve), tanda a recarga,
 * camión (cargar y cerrar el día), entrega del empleado, pago a confirmar y confirmación del dueño.
 *
 * Todo lo que crea lleva la marca "QA14" y se borra al final; después se verifica que no quedó nada y que
 * ningún tubo de la base quedó inconsistente (`tests/integridad.ts`). Nunca toca tandas que no armó.
 */

const admin = clienteAdmin();
const OXIGENO = "00000000-0000-4000-a000-000000000005";
const s = String(Date.now()).slice(-6);
const MARCA = `QA14 ${s}`;
const clienteNombre = `${MARCA} Taller`;
const LUGAR = { latitude: -34.2101, longitude: -59.2101 };
const numero = (k: number) => `96${s}${k}`;
const codigo = (k: number) => `P${numero(k)}WP`;
const vence18 = sumarDias(hoyAr(), 18);

let clienteId = "";
const tubos: Record<number, string> = {};
let limpio = false;
let tandasPrevias = new Set<string>();
let jornadasPrevias = new Set<string>();
/** Tubos que ya estaban (los reales y la semilla): los de otros tests que corren en paralelo no cuentan. */
let codigosPrevios = new Set<string>();
const problemas = async () =>
  (await problemasDeIntegridad(admin)).filter((p) => {
    const cod = p.split(":")[0]!;
    return codigosPrevios.has(cod) || cod.startsWith(`P96${s}`);
  });

test.describe.configure({ mode: "serial" });
test.skip(({ isMobile }) => !isMobile, "El recorrido de calle se hace en el celu");

test.beforeAll(async () => {
  tandasPrevias = await idsDeTandas(admin);
  codigosPrevios = new Set(((await admin.from("tubos").select("codigo")).data ?? []).map((t) => t.codigo));
  jornadasPrevias = new Set(((await admin.from("jornadas_camion").select("id")).data ?? []).map((j) => j.id));
  const { data: c, error } = await admin
    .from("clientes")
    .insert({ nombre: clienteNombre, direccion: "Calle QA 14", lat: LUGAR.latitude, lng: LUGAR.longitude, notas: MARCA })
    .select("id")
    .single();
  if (error) throw error;
  clienteId = c.id;
  // 1: entrega y retiro del dueño. 2: entrega del empleado. 3: vacío a recarga. 4: prueba por vencer. 5: camión.
  const filas = [
    { k: 1, estado: "galpon_lleno" as const, ph: "2024-03-01" },
    { k: 2, estado: "galpon_lleno" as const, ph: "2024-03-01" },
    { k: 3, estado: "galpon_vacio" as const, ph: "2024-03-01" },
    { k: 4, estado: "galpon_lleno" as const, ph: `${Number(vence18.slice(0, 4)) - 5}${vence18.slice(4)}` },
    { k: 5, estado: "galpon_lleno" as const, ph: "2024-03-01" },
  ];
  for (const f of filas) {
    const { data, error: e } = await admin
      .from("tubos")
      .insert({ codigo: codigo(f.k), numero_grabado: numero(f.k), gas_id: OXIGENO, capacidad: "6 m³", estado: f.estado, ph_ultima: f.ph })
      .select("id")
      .single();
    if (e) throw e;
    tubos[f.k] = data.id;
    // Con su alta, como un tubo cargado desde la app (el chequeo de integridad pide al menos un movimiento).
    await admin.from("movimientos").insert({ tubo_id: data.id, tipo: "alta", ocurrido_en: "2026-01-01T12:00:00Z", notas: MARCA });
  }
});

async function limpiar(): Promise<void> {
  const ids = Object.values(tubos);
  // El cliente del recorrido y el rápido que carga el empleado.
  const clientes = ((await admin.from("clientes").select("id").like("nombre", `${MARCA}%`)).data ?? []).map((c) => c.id);
  if (!clientes.includes(clienteId)) clientes.push(clienteId);
  const { data: visitas } = await admin.from("visitas").select("id, firma_path").in("cliente_id", clientes);
  const vids = (visitas ?? []).map((v) => v.id);
  const { data: remitos } = vids.length ? await admin.from("remitos").select("id, pdf_path").in("visita_id", vids) : { data: [] };
  const firmas = (visitas ?? []).flatMap((v) => (v.firma_path ? [v.firma_path] : []));
  const pdfs = (remitos ?? []).flatMap((r) => (r.pdf_path ? [r.pdf_path] : []));
  if (firmas.length) await admin.storage.from("firmas").remove(firmas);
  if (pdfs.length) await admin.storage.from("remitos").remove(pdfs);
  const rids = (remitos ?? []).map((r) => r.id);
  if (rids.length) {
    await admin.from("remito_items").delete().in("remito_id", rids);
    await admin.from("remitos").delete().in("id", rids);
  }
  const { data: items } = await admin.from("tanda_items").select("tanda_id").in("tubo_id", ids);
  const tandas = [...new Set((items ?? []).map((i) => i.tanda_id))];
  await admin.from("tanda_items").delete().in("tubo_id", ids);
  await admin.from("estadias").delete().in("tubo_id", ids);
  await admin.from("movimientos").delete().in("tubo_id", ids);
  await borrarTandasDelTest(admin, tandas, tandasPrevias);
  // El día del camión que abrió este recorrido (solo si lo abrió él).
  const { data: jornadas } = await admin.from("jornadas_camion").select("id");
  const nuevas = (jornadas ?? []).map((j) => j.id).filter((id) => !jornadasPrevias.has(id));
  if (nuevas.length) await admin.from("jornadas_camion").delete().in("id", nuevas);
  if (vids.length) await admin.from("visitas").delete().in("id", vids);
  await admin.from("pagos").delete().in("cliente_id", clientes);
  await admin.from("tubos").delete().in("id", ids);
  await admin.from("clientes_alquiler_hist").delete().in("cliente_id", clientes);
  await admin.from("clientes").delete().in("id", clientes);
  limpio = true;
}

test.afterAll(async () => {
  if (!limpio) await limpiar();
});

async function firmar(page: Page, nombre: string) {
  await page.getByRole("link", { name: "Terminar y firmar" }).click();
  await expect(page.getByRole("heading", { name: "Firma de quien recibe" })).toBeVisible();
  const caja = await page.locator("canvas").first().boundingBox();
  if (!caja) throw new Error("Sin lienzo de firma");
  await page.mouse.move(caja.x + 30, caja.y + 40);
  await page.mouse.down();
  await page.mouse.move(caja.x + 120, caja.y + 90, { steps: 8 });
  await page.mouse.move(caja.x + 220, caja.y + 50, { steps: 8 });
  await page.mouse.up();
  await page.getByLabel("Nombre de quien recibe").fill(nombre);
  await page.getByRole("button", { name: "Guardar remito" }).click();
  await expect(page.getByRole("heading", { name: "Listo." })).toBeVisible({ timeout: 20_000 });
}

/** "Sí, es acá" recién cuando la pantalla tiene la ubicación: antes, el toque se perdía a veces. */
async function siEsAca(page: Page) {
  await expect(page.getByText(/Ubicación guardada/)).toBeVisible();
  await page.getByRole("button", { name: "Sí, es acá" }).click();
}

async function estado(k: number) {
  return (await admin.from("tubos").select("estado").eq("id", tubos[k]!).single()).data?.estado;
}

test.describe("recorrido completo con clicks (QA 14/12)", () => {
  test.setTimeout(180_000);

  test.beforeEach(async ({ context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ ...LUGAR, accuracy: 10 });
  });

  test("dueño · Avisos muestra P1120455WP, parado en GLO", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/avisos");
    const parados = page.getByRole("region", { name: /Parados hace más de 60 días/ });
    await expect(parados.getByRole("listitem").filter({ hasText: "P1120455WP" })).toBeVisible();
  });

  test("dueño · entrega con firma y retiro del mismo tubo", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/escanear");
    await escribirNumero(page, numero(1));
    await expect(page.getByText(codigo(1))).toBeVisible();
    await page.getByRole("button", { name: "Seguir" }).click();
    await page.getByRole("button", { name: /Lo dejo en un cliente/ }).click();
    await expect(page.getByRole("heading", { name: "¿Dónde lo dejás?" })).toBeVisible();
    await expect(page.getByText(clienteNombre).first()).toBeVisible();
    await siEsAca(page);
    await expect(page.getByText("1 entregado")).toBeVisible();
    await firmar(page, "QA Entrega");
    expect(await estado(1)).toBe("cliente");

    await page.goto("/escanear");
    await escribirNumero(page, numero(1));
    await expect(page.getByText(`En ${clienteNombre}`)).toBeVisible();
    await page.getByRole("button", { name: "Seguir" }).click();
    await page.getByRole("button", { name: /Lo retiro vacío/ }).click();
    await expect(page.getByRole("heading", { name: "¿De dónde lo retirás?" })).toBeVisible();
    await siEsAca(page);
    await expect(page.getByText("1 retirado")).toBeVisible();
    await firmar(page, "QA Retiro");
    expect(["galpon_vacio", "camion"]).toContain(await estado(1));
  });

  test("dueño · prueba por vencer: aviso, entregar pide confirmar, y lo manda a prueba", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto(`/tubos/${tubos[4]}/accion`);
    await expect(page.getByText(/La prueba vence el \d{2}\/\d{2}\/\d{4} \(en 18 días\)/)).toBeVisible();
    const opciones = page.locator("main").getByRole("button");
    await expect(opciones.first()).toContainText("Lo mando a prueba hidráulica");

    await page.getByRole("button", { name: /Lo dejo en un cliente/ }).click();
    await expect(page.getByRole("heading", { name: "¿Dónde lo dejás?" })).toBeVisible();
    await siEsAca(page);
    const dialogo = page.getByRole("alertdialog");
    await expect(dialogo).toContainText("La prueba vence en 18 días y se le va a vencer en el cliente. ¿Lo entregás igual?");
    await dialogo.getByRole("button", { name: "Cancelar" }).click();
    expect(await estado(4)).toBe("galpon_lleno");

    await page.goto(`/tubos/${tubos[4]}/accion`);
    await page.getByRole("button", { name: /Lo mando a prueba hidráulica/ }).click();
    await expect(page.getByText(`Listo: el ${codigo(4)} salió a prueba hidráulica`)).toBeVisible();
    expect(await estado(4)).toBe("prueba");
  });

  test("dueño · la tanda a prueba se arma, sale y vuelve", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/tandas");
    const tarjeta = page.getByLabel(/A prueba hidráulica del/).filter({ hasText: codigo(4) });
    await expect(tarjeta.getByText("Armando, por salir")).toBeVisible();
    await expect(tarjeta.getByRole("link", { name: /Llegó/ })).toHaveCount(0);
    await tarjeta.getByRole("button", { name: "Salió la tanda" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Salió", exact: true }).click();
    await expect(tarjeta.getByText("Afuera", { exact: true })).toBeVisible();
    await expect(tarjeta.getByRole("link", { name: "Sumar tubos" })).toHaveCount(0);

    await tarjeta.getByRole("link", { name: /Llegó/ }).click();
    await expect(page.getByRole("heading", { name: "Volvió de la prueba hidráulica" })).toBeVisible();
    await page.getByRole("button", { name: "Seguir sin foto" }).click();
    await escribirNumero(page, numero(4));
    await expect(page.getByText(`${codigo(4)} volvió`)).toBeVisible();
    await page.getByRole("button", { name: "Listo, terminé" }).click();
    expect(await estado(4)).toBe("galpon_vacio");
  });

  test("dueño · tanda a recarga: arma, sale y vuelve lleno", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/tandas/nueva");
    await page.getByLabel("Proveedor o lugar (opcional)").fill(MARCA);
    await page.getByRole("button", { name: "Armar y escanear los tubos" }).click();
    await escribirNumero(page, numero(3));
    await expect(page.getByText(`${codigo(3)} en la tanda`)).toBeVisible();
    await page.getByRole("button", { name: "Listo, terminé" }).click();

    const tarjeta = page.getByLabel(/A recarga del/).filter({ hasText: MARCA });
    await tarjeta.getByRole("button", { name: "Salió la tanda" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Salió", exact: true }).click();
    await expect(tarjeta.getByText("Afuera", { exact: true })).toBeVisible();
    await tarjeta.getByRole("link", { name: "Llegó: escanear al recibir" }).click();
    await escribirNumero(page, numero(3));
    await expect(page.getByText(`${codigo(3)} volvió`)).toBeVisible();
    await page.getByRole("button", { name: "Listo, terminé" }).click();
    expect(await estado(3)).toBe("galpon_lleno");
  });

  test("dueño · camión: carga y cierra el día con el tubo de vuelta en el galpón", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/camion");
    await page.getByRole("link", { name: "Cargar tubos al camión" }).click();
    await escribirNumero(page, numero(5));
    await expect(page.getByText(`${codigo(5)} arriba`)).toBeVisible();
    await page.getByRole("button", { name: "Listo, terminé de cargar" }).click();
    await expect(page.getByRole("heading", { name: "Tu camión" })).toBeVisible();
    expect(await estado(5)).toBe("camion");
    await page.getByRole("link", { name: "Cerrar el día" }).click();
    await escribirNumero(page, numero(5));
    await expect(page.getByText(`${codigo(5)} en el galpón`)).toBeVisible();
    await page.getByRole("button", { name: "Terminar y cerrar el día" }).click();
    // Si en el camión hay otros tubos (P1077001WP de la semilla), pregunta: se cierra igual. El día lo borra la limpieza.
    const igual = page.getByRole("button", { name: "Cerrar igual" });
    if (await igual.isVisible({ timeout: 3_000 }).catch(() => false)) await igual.click();
    await expect(page.getByRole("heading", { name: /No falta nada\.|Falta/ })).toBeVisible();
    expect(await estado(5)).toBe("galpon_lleno");
  });

  test("empleado · rutas del dueño lo mandan al Inicio y «Ver tubo» de Avisos abre la acción", async ({ page }) => {
    await entrarYCrearClave(page, EMPLEADO.usuario, EMPLEADO.contrasena(), "2468");
    for (const ruta of ["/clientes/cargar", "/clientes/nuevo", `/tubos/${tubos[1]}`, "/tubos", "/cobros"]) {
      await page.goto(ruta);
      await expect(page, ruta).toHaveURL(/localhost:\d+\/$/);
    }
    await page.goto("/avisos");
    const ver = page.getByRole("link", { name: "Ver tubo" }).first();
    await expect(ver).toHaveAttribute("href", /^\/tubos\/[0-9a-f-]+\/accion$/);
    await ver.click();
    await expect(page.getByRole("heading", { name: "¿Qué hacés con este tubo?" })).toBeVisible();
  });

  test("empleado · entrega a un cliente nuevo cargado en el momento, con firma, y pago que queda a confirmar", async ({ page }) => {
    await entrarYCrearClave(page, EMPLEADO.usuario, EMPLEADO.contrasena(), "2468");
    await page.goto("/escanear");
    await escribirNumero(page, numero(2));
    await page.getByRole("button", { name: "Seguir" }).click();
    await page.getByRole("button", { name: /Lo dejo en un cliente/ }).click();
    await page.getByRole("link", { name: "Cliente nuevo" }).click();
    await expect(page).toHaveURL(/\/visita\/cliente\/nuevo/);
    await expect(page.getByRole("heading", { name: "Cliente nuevo" })).toBeVisible();
    await expect(page.getByLabel("Dirección").filter({ visible: true })).toHaveCount(0);
    // Por rol: Next deja montadas (ocultas) las pantallas anteriores, como la firma con su "Nombre de quien recibe".
    await page.getByRole("textbox", { name: "Nombre", exact: true }).fill(`${MARCA} Rápido`);
    await page.getByRole("textbox", { name: "Teléfono (WhatsApp, si lo tenés)" }).fill("11 5303-8409");
    await page.getByRole("button", { name: "Guardar cliente" }).click();
    await expect(page).toHaveURL(/\/visita\/cliente\?.*cliente=/);
    await siEsAca(page);
    await expect(page.getByText("1 entregado")).toBeVisible();
    await firmar(page, "QA Empleado");
    expect(await estado(2)).toBe("cliente");
    const { data: rapido } = await admin.from("clientes").select("telefono_e164, lat").eq("nombre", `${MARCA} Rápido`).single();
    expect(rapido?.telefono_e164).toBe("+5491153038409");
    // La ubicación del GPS se guardó con la entrega.
    expect(rapido?.lat).toBeCloseTo(LUGAR.latitude, 3);

    await page.goto(`/clientes/${clienteId}`);
    await page.getByRole("link", { name: "Cargar un pago" }).click();
    await page.getByLabel("Importe").fill("5.000");
    await page.getByRole("button", { name: "Guardar pago" }).click();
    const igual = page.getByRole("button", { name: "Guardar igual" });
    if (await igual.isVisible().catch(() => false)) await igual.click();
    await expect(page).toHaveURL(new RegExp(`/clientes/${clienteId}$`));
    const { data } = await admin.from("pagos").select("estado").eq("cliente_id", clienteId);
    expect(data?.map((p) => p.estado)).toEqual(["a_confirmar"]);
  });

  test("dueño · confirma el pago del empleado", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/cobros");
    await page.getByRole("link", { name: /Pagos a confirmar/ }).click();
    const pendiente = page.getByRole("list", { name: "Pagos a confirmar" }).getByRole("listitem").filter({ hasText: clienteNombre });
    await pendiente.getByRole("button", { name: "Confirmar" }).click();
    await expect(pendiente).toHaveCount(0);
    const { data } = await admin.from("pagos").select("estado").eq("cliente_id", clienteId);
    expect(data?.map((p) => p.estado)).toEqual(["confirmado"]);
  });

  test("al terminar: todo consistente, se borra lo de prueba y no queda nada", async () => {
    expect(await problemas()).toEqual([]);
    expect((await admin.from("jornadas_camion").select("id").eq("cerrada", false)).data).toEqual([]);
    await limpiar();
    const quedan = await Promise.all([
      admin.from("tubos").select("id").like("codigo", `P96${s}%`),
      admin.from("clientes").select("id").like("nombre", `${MARCA}%`),
      admin.from("movimientos").select("id").in("tubo_id", Object.values(tubos)),
      admin.from("tandas").select("id").eq("destino", MARCA),
      admin.from("pagos").select("id").eq("cliente_id", clienteId),
    ]);
    for (const q of quedan) expect(q.data).toEqual([]);
    const { data: todas } = await admin.from("tandas").select("id");
    expect((todas ?? []).filter((t) => !tandasPrevias.has(t.id))).toEqual([]);
    expect(await problemas()).toEqual([]);
  });
});
