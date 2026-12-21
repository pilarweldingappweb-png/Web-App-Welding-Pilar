import { mkdirSync, writeFileSync } from "node:fs";
import type { Browser, Locator, Page } from "@playwright/test";
import { EN_CLIENTE_1, SESION, cliente, codigo, db, escribirNumero, expect, ir, numero, pagoEnPasos, pasarClave, test, tubo, type Rol } from "./ayuda";

/**
 * Capturas de los manuales en PDF (docs/manual/pdf). Corre con la suite de producción (datos QA-TEST, se borran al
 * final), contra el servidor local, y después `npx tsx scripts/manual-pdf.mts` arma los dos PDF:
 *   BASE_URL=http://localhost:3100 QA_NUMERADOR_SCRIPT=… npx playwright test -c playwright.prod.config.ts --project=manual
 * En las capturas los nombres QA-TEST se cambian por nombres de ejemplo solo para la foto: la pantalla es la misma.
 */
const DIR = "docs/manual/pdf/capturas";
mkdirSync(DIR, { recursive: true });

const NOMBRES: [RegExp, string][] = [
  [/QA-TEST Cliente 5 Metalúrgica y Tornería Hermanos Fernández con nombre larguísimo S\.R\.L\./g, "Tornería Hermanos Fernández S.R.L."],
  [/QA-TEST Cliente 3 sin ubicación/g, "Herrería San José"],
  [/QA-TEST Cliente 1/g, "Metalúrgica Del Viso"],
  [/QA-TEST Cliente 2/g, "Talleres Pilar"],
  [/QA-TEST Cliente 4/g, "Soldaduras Ruta 8"],
  [/QA-TEST Empleado/g, "César"],
  [/(Hola|Buen día|Buenas tardes|Buenas noches), QA-TEST/g, "$1, César"],
  [/^QE$/g, "CE"],
  [/^QA-TEST$/g, "César"],
  [/¿No sos QA-TEST\?/g, "¿No sos César?"],
  [/Rubén Prueba/g, "Rubén"],
  [/César Prueba/g, "Martín"],
  [/empleado-prueba/g, "martin"],
  [/qa-test-empleado/g, "cesar"],
  [/QA-TEST\s*/g, ""],
];

async function limpiarNombres(page: Page) {
  await page.evaluate(`(() => {
    const reglas = ${JSON.stringify(NOMBRES.map(([r, t]) => [r.source, t]))}.map(([s, t]) => [new RegExp(s, "g"), t]);
    const cambiar = (s) => reglas.reduce((a, [r, t]) => a.replace(r, t), s);
    const antes = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) if (/QA-TEST|qa-test|Prueba|prueba»|^QE$/.test(n.textContent)) { antes.push([n, n.textContent]); n.textContent = cambiar(n.textContent); }
    for (const i of document.querySelectorAll("input, textarea")) if (/QA-TEST/.test(i.value)) { antes.push([i, i.value, true]); i.value = cambiar(i.value); }
    window.__antes = antes;
  })()`);
}

const faltan: string[] = [];

/** Saca la captura de lo que se ve (como en el celu). `hasta`: baja hasta ese elemento antes. */
async function sacar(page: Page, nombre: string, hasta?: Locator | number) {
  try {
    await page.waitForLoadState("networkidle", { timeout: 8_000 }).catch(() => undefined);
    await page.waitForFunction(() => !document.querySelector(".animate-skeleton"), undefined, { timeout: 15_000 }).catch(() => undefined);
    if (typeof hasta === "number") await page.evaluate((y) => window.scrollTo(0, y), hasta);
    else if (hasta) await hasta.first().scrollIntoViewIfNeeded({ timeout: 8_000 });
    await page.waitForTimeout(700);
    await limpiarNombres(page);
    await page.screenshot({ path: `${DIR}/${nombre}.jpg`, type: "jpeg", quality: 82 });
    writeFileSync(`${DIR}/${nombre}.txt`, await page.locator("body").innerText().catch(() => ""));
    // Vuelve los nombres QA-TEST: la página sigue usándose después de la captura.
    await page.evaluate(`(() => { for (const [n, t, valor] of (window.__antes || [])) { if (valor) n.value = t; else n.textContent = t; } window.__antes = []; })()`);
  } catch (e) {
    faltan.push(`${nombre}: ${(e as Error).message.slice(0, 120)}`);
  }
}

async function paso(nombre: string, f: () => Promise<unknown>) {
  try {
    await f();
  } catch (e) {
    faltan.push(`${nombre}: ${(e as Error).message.split("\n")[0]!.slice(0, 160)}`);
  }
}

test.describe.configure({ mode: "serial" });
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, actionTimeout: 15_000, navigationTimeout: 30_000 });
test.afterAll(() => writeFileSync(`${DIR}/_faltan.txt`, faltan.join("\n")));

test.describe("empleado", () => {
test.use({ rol: "empleado" });
test("manual · empleado", async ({ page, context }) => {
  test.setTimeout(15 * 60_000);
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(EN_CLIENTE_1);
  const rol: Rol = "empleado";
  await ir(page, "/", rol);
  await sacar(page, "e01-hoy");
  await paso("empleado clave y menú", async () => {
    const ctx = await page.context().browser()!.newContext({ storageState: SESION.empleado, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-AR" });
    const p = await ctx.newPage();
    await ctx.clearCookies({ name: "wp-desbloqueo" });
    await p.goto("/clave");
    await sacar(p, "e00-clave");
    await ctx.close();
    await page.getByRole("button", { name: /^Menú/ }).first().click();
    await sacar(page, "e01b-menu");
    await page.keyboard.press("Escape");
  });
  await paso("empleado login", async () => {
    const ctx = await page.context().browser()!.newContext({ storageState: { cookies: [], origins: [] }, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-AR" });
    const p = await ctx.newPage();
    await p.goto("/login");
    await p.getByLabel("Mail o usuario").fill("cesar");
    await sacar(p, "e00-entrar");
    await ctx.close();
  });
  // Entrega completa del empleado: tubo 2 a Cliente 1.
  await paso("empleado entrega", async () => {
    await ir(page, `/escanear?codigo=${codigo(2)}`, rol);
    await expect(page.getByText(codigo(2))).toBeVisible();
    await sacar(page, "e10-escaner-lleno");
    await ir(page, `/tubos/${tubo(2)}/accion`, rol);
    await sacar(page, "e11-accion-lleno");
    await page.getByRole("button", { name: /Lo dejo en un cliente/ }).click();
    await expect(page.getByText(/Ubicación guardada/)).toBeVisible({ timeout: 20_000 });
    await sacar(page, "e12-donde-lo-dejas");
    await sacar(page, "e12b-cliente-nuevo-boton", 100_000);
    await page.getByRole("button", { name: "Sí, es acá" }).click();
    await expect(page.locator("[data-contador-visita]")).toContainText("1 tubo");
    await sacar(page, "e13-visita");
    await page.getByRole("link", { name: "Terminar y firmar" }).click();
    await expect(page.getByRole("list", { name: "Pasos para cerrar la entrega" })).toBeVisible();
    const caja = await page.locator("canvas").first().boundingBox();
    if (!caja) throw new Error("sin lienzo");
    await page.mouse.move(caja.x + 40, caja.y + 60);
    await page.mouse.down();
    for (const [x, y] of [[80, 30], [120, 90], [160, 40], [200, 85], [250, 50]]) await page.mouse.move(caja.x + x!, caja.y + y!, { steps: 6 });
    await page.mouse.up();
    await page.getByLabel("Nombre de quien recibe").fill("Juan Pérez");
    await sacar(page, "e14-firma");
    await page.getByRole("button", { name: "Guardar remito" }).click();
    await expect(page.getByRole("heading", { name: "Listo." })).toBeVisible({ timeout: 30_000 });
    await sacar(page, "e15-listo");
  });
  await paso("empleado retiro", async () => {
    await ir(page, `/escanear?codigo=${codigo(15)}`, rol);
    await expect(page.getByText(codigo(15))).toBeVisible();
    await sacar(page, "e16-escaner-en-cliente");
    await ir(page, `/tubos/${tubo(15)}/accion`, rol);
    await sacar(page, "e17-accion-en-cliente");
  });
  await paso("empleado cliente nuevo", async () => {
    await ir(page, `/visita/cliente/nuevo?volver=${encodeURIComponent("/escanear")}`, rol);
    await sacar(page, "e18-cliente-nuevo");
    await ir(page, "/clientes", rol);
    await sacar(page, "e19-clientes");
  });
  await paso("empleado pago pasos", async () => {
    await ir(page, `/clientes/${cliente(4)}/pago`, rol);
    await page.getByLabel("Importe").fill("8000");
    await sacar(page, "e20-pago-importe");
    await page.getByRole("button", { name: "Seguir", exact: true }).click();
    await page.getByRole("button", { name: "Efectivo", exact: true }).click();
    await sacar(page, "e21-pago-medio");
    await page.getByRole("button", { name: "Seguir", exact: true }).click();
    await sacar(page, "e22-pago-comprobante");
  });
  await paso("camion", async () => {
    await ir(page, "/camion", rol);
    await sacar(page, "e02-camion-vacio");
    await page.getByRole("link", { name: "Cargar tubos al camión" }).first().click();
    await escribirNumero(page, numero(3));
    await escribirNumero(page, numero(4));
    await sacar(page, "e03-camion-cargando");
    await page.getByRole("button", { name: "Listo, terminé de cargar" }).click();
    await expect(page.getByRole("heading", { name: "Tu camión" })).toBeVisible();
    await sacar(page, "e04-camion-con-tubos");
    await page.getByRole("link", { name: "Cerrar el día" }).click();
    await page.waitForTimeout(800);
    await page.keyboard.press("Escape");
    await sacar(page, "e05-cerrar-dia");
  });
  await paso("escanear empleado", async () => {
    await ir(page, `/escanear?codigo=${codigo(8)}`, rol);
    await expect(page.getByText(codigo(8))).toBeVisible();
    await sacar(page, "e06-escaner-vencido");
    await ir(page, `/clientes/${cliente(2)}`, rol);
    await sacar(page, "e07-ficha-cliente");
  });
  await paso("pago empleado", async () => {
    await ir(page, `/clientes/${cliente(2)}/pago`, rol);
    await pagoEnPasos(page, { importe: "15000", medio: "Efectivo" });
    await sacar(page, "e08-pago-revisar");
    await page.getByRole("button", { name: "Guardar pago" }).click();
    await page.waitForURL((u) => !u.pathname.endsWith("/pago"), { timeout: 30_000 });
  });
  await ir(page, "/avisos", rol);
  await sacar(page, "e09-avisos");
  await compu(page.context().browser()!, "empleado");
});
});

test("manual · dueño", async ({ page, context, browser }) => {
  test.setTimeout(25 * 60_000);
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(EN_CLIENTE_1);

  // Entrar: pantallas sin sesión.
  await paso("login", async () => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-AR" });
    const p = await ctx.newPage();
    await p.goto("/login");
    await sacar(p, "o01-entrar");
    await p.goto("/recuperar");
    await sacar(p, "o01b-recuperar");
    await ctx.close();
  });
  await paso("clave", async () => {
    // La pantalla de la clave: misma sesión, bloqueada a propósito.
    const ctx = await browser.newContext({ storageState: SESION.duenio, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-AR" });
    const p = await ctx.newPage();
    await ctx.clearCookies({ name: "wp-desbloqueo" });
    await p.goto("/clave");
    await sacar(p, "o02-clave");
    await ctx.close();
  });

  // Facturas y pago de ejemplo para la cuenta corriente y Cobros.
  await paso("factura vieja", async () => {
    await ir(page, "/");
    await page.waitForLoadState("networkidle").catch(() => undefined);
    await ir(page, `/clientes/${cliente(2)}/factura`);
    await page.getByLabel("Número de factura").fill("0003-00001234");
    await page.getByLabel("Fecha", { exact: true }).fill("2026-10-05");
    await page.getByLabel("Importe").fill("45360");
    await page.getByRole("button", { name: "Guardar factura" }).click();
    await expect(page).toHaveURL(/ver=cuenta/);
    await ir(page, `/clientes/${cliente(4)}/factura`);
    await page.getByLabel("Número de factura").fill("0003-00001240");
    await page.getByLabel("Fecha", { exact: true }).fill("2026-11-02");
    await page.getByLabel("Importe").fill("28500");
    await page.getByRole("button", { name: "Guardar factura" }).click();
    await expect(page).toHaveURL(/ver=cuenta/);
  });
  await paso("factura nueva", async () => {
    await ir(page, `/clientes/${cliente(2)}/factura`);
    await page.getByLabel("Número de factura").fill("0003-00001301");
    await page.getByLabel("Fecha", { exact: true }).fill("2026-12-01");
    await page.getByLabel("Importe").fill("22680");
    await sacar(page, "o40-cargar-factura");
    await page.getByRole("button", { name: "Guardar factura" }).click();
    await expect(page).toHaveURL(/ver=cuenta/);
  });
  await paso("pago dueño", async () => {
    await ir(page, `/clientes/${cliente(2)}/pago`);
    await sacar(page, "o41-pago-importe");
    await page.getByLabel("Importe").fill("20000");
    await page.getByRole("button", { name: "Seguir", exact: true }).click();
    await sacar(page, "o42-pago-medio");
    await page.getByRole("button", { name: "Transferencia", exact: true }).click();
    await page.getByRole("button", { name: "Seguir", exact: true }).click();
    await sacar(page, "o43-pago-comprobante");
    await page.getByRole("button", { name: "No tengo comprobante" }).click();
    await sacar(page, "o44-pago-revisar");
    await page.getByRole("button", { name: "Guardar pago" }).click();
    await expect(page).toHaveURL(/ver=cuenta/);
    await sacar(page, "o45-cuenta-corriente");
    await sacar(page, "o46-cuenta-corriente-abajo", page.getByText(/Actividad|Movimientos de la cuenta/).last());
  });

  // Recorrido (solo si hoy no hay paradas reales).
  await paso("recorrido", async () => {
    const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
    const { data: reales } = await db.from("paradas").select("cliente_id").eq("fecha", hoy);
    const qa = new Set([1, 2, 3, 4, 5].map(cliente));
    if ((reales ?? []).some((p) => !qa.has(p.cliente_id ?? ""))) throw new Error("hay paradas reales hoy: no se toca el recorrido");
    await ir(page, "/mapa?ver=recorrido");
    await sacar(page, "o50-recorrido-vacio");
    for (const [n, que] of [[1, "Retirar vacíos"], [4, "Llevar llenos"]] as const) {
      await page.getByRole("button", { name: "Agregar parada" }).first().click();
      await page.getByLabel("¿Qué cliente?").fill(`QA-TEST Cliente ${n}`);
      await page.getByRole("button", { name: new RegExp(`QA-TEST Cliente ${n}`) }).first().click();
      if (n === 4) await sacar(page, "o51-agregar-parada");
      await page.getByRole("button", { name: que }).click();
      await page.getByRole("button", { name: "Sumar al recorrido" }).click();
      await expect(page.getByText(/^Agregando/)).toHaveCount(0, { timeout: 20_000 });
      await page.waitForTimeout(800);
    }
    await sacar(page, "o52-recorrido");
    await page.getByRole("button", { name: /^Opciones de QA-TEST Cliente 1/ }).click();
    await sacar(page, "o53-opciones-parada");
    await page.keyboard.press("Escape");
    await ir(page, "/mapa?ver=clientes");
    await page.waitForTimeout(2500);
    await sacar(page, "o54-mapa-clientes");
  });

  // Hoy y menú.
  await ir(page, "/");
  await sacar(page, "o03-hoy");
  await sacar(page, "o04-hoy-medio", 600);
  await sacar(page, "o05-hoy-abajo", 100_000);
  await paso("menú", async () => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole("button", { name: /^Menú/ }).first().click();
    await sacar(page, "o06-menu");
    await page.keyboard.press("Escape");
  });

  // Escanear y ¿Qué hacés?
  await ir(page, "/escanear");
  await sacar(page, "o10-escaner");
  await paso("teclado", async () => {
    await page.getByRole("button", { name: /escribir el número grabado/i }).first().click();
    for (const d of numero(1)) await page.getByRole("dialog").getByRole("button", { name: d, exact: true }).click();
    await sacar(page, "o11-teclado");
  });
  await ir(page, `/escanear?codigo=${codigo(1)}`);
  await sacar(page, "o12-escaner-lleno");
  await ir(page, `/escanear?codigo=${codigo(15)}`);
  await sacar(page, "o13-escaner-en-cliente");
  await ir(page, `/escanear?codigo=${codigo(8)}`);
  await sacar(page, "o14-escaner-vencido");
  await ir(page, `/tubos/${tubo(15)}/accion`);
  await sacar(page, "o15-accion-en-cliente");
  await ir(page, `/tubos/${tubo(7)}/accion`);
  await sacar(page, "o16-accion-por-vencer");
  await ir(page, `/tubos/${tubo(9)}/accion`);
  await sacar(page, "o17-accion-vacio");

  // Entrega completa: tubo 1 a Cliente 1.
  await paso("entrega", async () => {
    await ir(page, `/tubos/${tubo(1)}/accion`);
    await sacar(page, "o20-accion-lleno");
    await page.getByRole("button", { name: /Lo dejo en un cliente/ }).click();
    await expect(page.getByText(/Ubicación guardada/)).toBeVisible({ timeout: 20_000 });
    await sacar(page, "o21-donde-lo-dejas");
    await page.getByRole("button", { name: "Sí, es acá" }).click();
    await expect(page.locator("[data-contador-visita]")).toContainText("1 tubo");
    await sacar(page, "o22-visita");
    await page.getByRole("link", { name: "Terminar y firmar" }).click();
    await expect(page.getByRole("list", { name: "Pasos para cerrar la entrega" })).toBeVisible();
    const caja = await page.locator("canvas").first().boundingBox();
    if (!caja) throw new Error("sin lienzo");
    await page.mouse.move(caja.x + 40, caja.y + 60);
    await page.mouse.down();
    for (const [x, y] of [[80, 30], [120, 90], [160, 40], [200, 85], [250, 50]]) await page.mouse.move(caja.x + x!, caja.y + y!, { steps: 6 });
    await page.mouse.up();
    await page.getByLabel("Nombre de quien recibe").fill("Juan Pérez");
    await sacar(page, "o23-firma");
    await page.getByRole("button", { name: "Guardar remito" }).click();
    await expect(page.getByRole("heading", { name: "Listo." })).toBeVisible({ timeout: 30_000 });
    await sacar(page, "o24-listo");
  });

  // Tubos.
  await ir(page, "/tubos");
  await sacar(page, "o30-tubos");
  await paso("filtro", async () => {
    await page.getByRole("button", { name: /^En clientes/ }).first().click();
    await sacar(page, "o31-tubos-en-clientes");
  });
  await ir(page, `/tubos/${tubo(15)}`);
  await sacar(page, "o32-hoja-de-vida");
  await sacar(page, "o33-hoja-de-vida-abajo", page.getByRole("link", { name: /Registrar un movimiento/ }));
  await ir(page, "/tubos/nuevo");
  await sacar(page, "o34-agregar-tubos");

  // Tandas.
  await paso("tanda", async () => {
    await ir(page, "/tandas/nueva");
    await page.getByLabel("Proveedor o lugar (opcional)").fill("QA-TEST Recargas del Norte");
    await sacar(page, "o35-tanda-nueva");
    await page.getByRole("button", { name: "Armar y escanear los tubos" }).click();
    await escribirNumero(page, numero(9));
    await escribirNumero(page, numero(10));
    await sacar(page, "o36-tanda-escanear");
    await page.getByRole("button", { name: "Listo, terminé" }).click();
    await page.waitForURL(/\/tandas/);
    await expect(page.getByText("Armando, por salir").first()).toBeVisible({ timeout: 20_000 });
    await sacar(page, "o37-tandas");
  });

  // Clientes.
  await ir(page, "/clientes?filtro=con_tubos");
  await sacar(page, "o60-clientes");
  await ir(page, `/clientes/${cliente(2)}`);
  await sacar(page, "o61-ficha-cliente");
  await sacar(page, "o62-ficha-cliente-tubos", page.getByText(/Tiene \d+ tubo/).first());
  await ir(page, "/clientes/nuevo");
  await sacar(page, "o63-cliente-nuevo");
  await ir(page, `/clientes/${cliente(2)}/editar`);
  await sacar(page, "o64-editar-cliente");
  await ir(page, "/clientes/importar");
  await sacar(page, "o65-cargar-varios");

  // Cobros.
  await ir(page, "/cobros");
  await sacar(page, "o70-cobros");
  await sacar(page, "o71-cobros-abajo", 100_000);
  await ir(page, "/cobros?ver=deben");
  await sacar(page, "o72-te-deben");
  await ir(page, "/cobros?ver=confirmar");
  await sacar(page, "o73-a-confirmar");

  // Avisos.
  await ir(page, "/avisos");
  await sacar(page, "o80-avisos");
  await sacar(page, "o81-avisos-abajo", 100_000);

  // Configuración.
  await ir(page, "/configuracion");
  await sacar(page, "o90-configuracion");
  for (const s of ["negocio", "precios", "alquiler", "gases", "avisos"]) {
    await ir(page, `/configuracion/${s}`);
    await sacar(page, `o91-config-${s}`);
  }
  await ir(page, "/configuracion/usuarios");
  await sacar(page, "o92-usuarios");
  await paso("agregar empleado", async () => {
    await sacar(page, "o93-agregar-empleado", page.getByRole("button", { name: "Crear usuario" }));
  });

  // En la compu.
  await compu(browser, "duenio");
});

async function compu(browser: Browser, rol: Rol) {
  const ctx = await browser.newContext({ storageState: SESION[rol], viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: "es-AR", timezoneId: "America/Argentina/Buenos_Aires" });
  await ctx.grantPermissions(["geolocation"]);
  await ctx.setGeolocation(EN_CLIENTE_1);
  const p = await ctx.newPage();
  const rutas: [string, string][] =
    rol === "duenio"
      ? [
          ["d01-hoy", "/"],
          ["d02-tubos", "/tubos"],
          ["d03-hoja-de-vida", `/tubos/${tubo(15)}`],
          ["d04-agregar-tubos", "/tubos/nuevo"],
          ["d05-escaner", `/escanear?codigo=${codigo(2)}`],
          ["d06-accion", `/tubos/${tubo(2)}/accion`],
          ["d07-clientes", `/clientes/${cliente(2)}`],
          ["d08-cuenta-corriente", `/clientes/${cliente(2)}?ver=cuenta`],
          ["d09-cargar-factura", `/clientes/${cliente(4)}/factura`],
          ["d10-cargar-pago", `/clientes/${cliente(4)}/pago`],
          ["d11-cliente-nuevo", "/clientes/nuevo"],
          ["d12-cargar-varios", "/clientes/importar"],
          ["d13-recorrido", "/mapa?ver=recorrido"],
          ["d14-mapa-clientes", "/mapa?ver=clientes"],
          ["d15-cobros", "/cobros"],
          ["d16-te-deben", "/cobros?ver=deben"],
          ["d17-a-confirmar", "/cobros?ver=confirmar"],
          ["d18-avisos", "/avisos"],
          ["d19-tandas", "/tandas"],
          ["d20-configuracion", "/configuracion"],
          ["d21-usuarios", "/configuracion/usuarios"],
        ]
      : [
          ["de01-hoy", "/"],
          ["de02-camion", "/camion"],
          ["de03-escaner", `/escanear?codigo=${codigo(5)}`],
          ["de04-accion", `/tubos/${tubo(5)}/accion`],
          ["de05-clientes", `/clientes/${cliente(2)}`],
          ["de06-cargar-pago", `/clientes/${cliente(2)}/pago`],
          ["de07-avisos", "/avisos"],
        ];
  for (const [n, ruta] of rutas) {
    await paso(n, async () => {
      await p.goto(ruta);
      await pasarClave(p, rol);
      if (ruta.startsWith("/mapa")) await p.waitForTimeout(2500);
      await sacar(p, n);
    });
  }
  await paso(`${rol}-menu`, async () => {
    if (rol !== "duenio") return;
    await p.goto("/");
    await p.getByRole("button", { name: /Menú/ }).first().click();
    await sacar(p, "d22-menu");
  });
  await ctx.close();
}
