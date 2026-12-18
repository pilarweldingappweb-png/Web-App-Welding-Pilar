import { mkdirSync, writeFileSync } from "node:fs";
import { test, type Browser, type Page } from "@playwright/test";
import { clienteAdmin } from "../../rls/ayuda";
import { teclear } from "../ayuda";
import { CLAVE, entrarComo, esperarQuieta, leerDatos, nuevoContexto, type Rol } from "./ayuda-qa";

/**
 * Testeo completo, §2 F12 y §4: casos límite. Solo anota lo que pasa (no falla): el informe lo lee de
 * test-results/testeo/flujos.json. Borra lo que crea.
 */

const SALIDA = ".playwright-mcp/testeo";
const notas: Record<string, unknown> = {};
const admin = clienteAdmin();

async function abrir(browser: Browser, rol: Rol, ancho = 390): Promise<Page> {
  const ctx = await nuevoContexto(browser, { nombre: "x", ancho, alto: ancho < 800 ? 844 : 800, celu: ancho < 800 });
  const page = await ctx.newPage();
  await entrarComo(page, rol);
  return page;
}

async function textoAlertas(page: Page): Promise<string[]> {
  return (await page.locator("[role='alert'], [role='status'], [aria-live]").allInnerTexts()).map((t) => t.trim()).filter(Boolean);
}

test.describe.configure({ mode: "serial" });

test.afterAll(() => {
  mkdirSync(SALIDA, { recursive: true });
  writeFileSync(`${SALIDA}/flujos${process.env.QA_TESTEO ? "-2" : ""}.json`, JSON.stringify(notas, null, 2));
});

test("F12 · sin conexión al guardar un pago, y reintento", async ({ browser }) => {
  const d = leerDatos();
  const page = await abrir(browser, "duenio");
  await page.goto(`/clientes/${d.largo}/pago`);
  await page.getByLabel("Importe").fill("4.321");
  await page.getByRole("button", { name: "Seguir", exact: true }).click();
  await page.getByRole("button", { name: "Efectivo", exact: true }).click();
  await page.getByRole("button", { name: "Seguir", exact: true }).click();
  await page.getByRole("button", { name: "No tengo comprobante" }).click();
  await page.context().setOffline(true);
  await page.getByRole("button", { name: "Guardar pago" }).click();
  await page.waitForTimeout(4000);
  const sinRed = { alertas: await textoAlertas(page), boton: await page.getByRole("button", { name: /Guardar pago|Reintentar/ }).innerText().catch(() => "—") };
  await page.context().setOffline(false);
  await page.getByRole("button", { name: /Guardar pago|Reintentar/ }).click().catch(() => undefined);
  await page.waitForTimeout(5000);
  const { count } = await admin.from("pagos").select("id", { count: "exact", head: true }).eq("cliente_id", d.largo).eq("importe", 4321);
  notas.sinConexionPago = { sinRed, despuesUrl: page.url(), pagosCreados: count };
  await admin.from("pagos").delete().eq("cliente_id", d.largo).eq("importe", 4321);
});

test("F12 · 3G lento: cuánto tarda en mostrar que está guardando", async ({ browser }) => {
  const d = leerDatos();
  const page = await abrir(browser, "duenio");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 400, downloadThroughput: 50_000, uploadThroughput: 20_000 });
  const t0 = Date.now();
  await page.goto(`/clientes/${d.largo}`);
  await page.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 60_000 });
  const carga = Date.now() - t0;
  const t1 = Date.now();
  await page.getByRole("link", { name: /Cuenta corriente/ }).first().click();
  // ¿Hay alguna señal de carga en el primer medio segundo?
  await page.waitForTimeout(500);
  const senal = await page.evaluate(() => document.querySelectorAll("[aria-busy='true'], .animate-pulse, .animate-spin").length);
  await page.waitForURL(/ver=cuenta/, { timeout: 60_000 }).catch(() => undefined);
  notas.tresG = { cargaFichaMs: carga, pestanaCuentaMs: Date.now() - t1, senalDeCargaA500ms: senal > 0 };
});

test("F12 · valores raros en el importe del pago", async ({ browser }) => {
  const d = leerDatos();
  const page = await abrir(browser, "duenio");
  const res: Record<string, string> = {};
  for (const v of ["0", "-500", "1,5", "😀", "99999999999", "1.000.000.000", "   "]) {
    await page.goto(`/clientes/${d.largo}/pago`);
    await page.getByLabel("Importe").fill(v);
    await page.getByRole("button", { name: "Seguir", exact: true }).click();
    await page.waitForTimeout(400);
    const error = await page.locator("[role='alert']").allInnerTexts();
    const paso = await page.getByText(/Paso \d de 4/).first().innerText().catch(() => "?");
    res[JSON.stringify(v)] = `${paso} · ${error.join(" / ") || "sin error"}`;
  }
  notas.importesRaros = res;
});

test("F12 · cliente nuevo: nombre larguísimo, emojis y recargar a mitad", async ({ browser }) => {
  const page = await abrir(browser, "duenio");
  await page.goto("/clientes/nuevo");
  await page.getByLabel("Nombre").fill("QA Raro " + "Muy ".repeat(60) + "😀");
  await page.reload();
  await esperarQuieta(page);
  notas.recargarClienteNuevo = { nombreDespuesDeRecargar: await page.getByLabel("Nombre").inputValue() };
  await page.getByLabel("Nombre").fill("");
  await page.getByRole("button", { name: /Guardar/ }).click({ force: true }).catch(() => undefined);
  notas.clienteSinNombre = { desactivado: await page.getByRole("button", { name: /Guardar/ }).isDisabled(), alertas: await textoAlertas(page) };
});

test("F12 · volver atrás con el navegador a mitad del pago", async ({ browser }) => {
  const d = leerDatos();
  const page = await abrir(browser, "duenio");
  await page.goto(`/clientes/${d.largo}`);
  await page.goto(`/clientes/${d.largo}/pago`);
  await page.getByLabel("Importe").fill("777");
  await page.getByRole("button", { name: "Seguir", exact: true }).click();
  await page.goBack();
  await page.waitForTimeout(1200);
  const dialogo = await page.getByRole("alertdialog").innerText().catch(() => null);
  notas.atrasEnPago = { url: page.url().replace("http://localhost:3100", ""), dialogo };
});

test("F12 · sesión vencida a mitad de un formulario", async ({ browser }) => {
  const page = await abrir(browser, "duenio");
  await page.goto("/clientes/nuevo");
  await page.getByLabel("Nombre").fill("QA Sesion vencida");
  await page.context().clearCookies();
  await page.getByRole("button", { name: "No, solo acarreo" }).click().catch(() => undefined);
  await page.getByRole("button", { name: /Guardar/ }).click().catch(() => undefined);
  await page.waitForTimeout(4000);
  const { count } = await admin.from("clientes").select("id", { count: "exact", head: true }).eq("nombre", "QA Sesion vencida");
  notas.sesionVencida = { url: page.url().replace("http://localhost:3100", ""), alertas: await textoAlertas(page), creado: count };
  await admin.from("clientes").delete().eq("nombre", "QA Sesion vencida");
});

test("F12 · escanear códigos raros y cámara sin permiso", async ({ browser }) => {
  const page = await abrir(browser, "duenio");
  await page.goto("/escanear");
  await page.waitForTimeout(3000);
  const camara = await textoAlertas(page);
  const res: Record<string, string> = {};
  for (const codigo of ["ABC-999", "P0000000XX", "7791234567890"]) {
    await page.goto("/escanear");
    await page.getByRole("button", { name: /escribir el número grabado/i }).first().click();
    const hoja = page.getByRole("dialog");
    await hoja.getByRole("button", { name: /Tiene letras/ }).click();
    await hoja.getByRole("textbox").fill(codigo);
    await hoja.getByRole("button", { name: "Buscar tubo" }).click();
    await page.waitForTimeout(2000);
    res[codigo] = (await page.locator("main").innerText()).replace(/\s+/g, " ").slice(0, 220);
  }
  notas.escaneoRaro = { camaraSinPermiso: camara, codigos: res };
});

test("F9 · globito de avisos: se borra al entrar, no vuelve, otro celu y empleado", async ({ browser }) => {
  test.setTimeout(180_000);
  const leer = async (p: Page) => (await p.getByRole("navigation", { name: "Menú principal" }).getByRole("link", { name: /Avisos/ }).first().getAttribute("aria-label")) ?? "sin número";
  const a = await abrir(browser, "duenio");
  await a.goto("/");
  await esperarQuieta(a);
  const antes = await leer(a);
  await a.goto("/avisos");
  await esperarQuieta(a);
  await a.goto("/");
  await esperarQuieta(a);
  const despues = await leer(a);
  await a.reload();
  await esperarQuieta(a);
  const recargado = await leer(a);
  const b = await abrir(browser, "duenio");
  await esperarQuieta(b);
  const otroCelu = await leer(b);
  const e = await abrir(browser, "empleado");
  await esperarQuieta(e);
  const empleado = await leer(e);
  notas.globito = { antes, despuesDeEntrar: despues, recargado, otroCelu, empleado };
  void CLAVE;
  void teclear;
});
