import { writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import {
  CARPETA,
  TAMANOS,
  entrarComo,
  escucharConsola,
  esperarQuieta,
  leerDatos,
  nuevoContexto,
  pasarClave,
  revisar,
  type Rol,
} from "./ayuda-qa";

/**
 * Paso 2 (estados) y §3.5 de docs/prompt-qa-entrega.md: cargando, vacío, error, sin conexión y red lenta, en celu 390.
 * Capturas en docs/qa/<rol>-390-<pantalla>-<estado>.png; lo observado en docs/qa/resultados/estados-<rol>.json.
 */

const CELU = TAMANOS[0]!;
type Obs = Record<string, unknown>;

async function foto(page: Page, rol: Rol, pantalla: string, estado: string) {
  await page.screenshot({ path: `${CARPETA.capturas}/${rol}-390-${pantalla}-${estado}.png`, fullPage: true });
}

/** Red 3G lenta de Chrome DevTools (400 kb/s, 2 s de latencia). */
async function redLenta(page: Page, activa: boolean) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: activa ? 2000 : 0,
    downloadThroughput: activa ? (400 * 1024) / 8 : -1,
    uploadThroughput: activa ? (400 * 1024) / 8 : -1,
  });
}

/** Navega con red lenta y fotografía lo primero que se ve (skeleton o lo que haya). */
async function cargando(page: Page, rol: Rol, pantalla: string, ruta: string, obs: Obs) {
  await redLenta(page, true);
  await page.goto(ruta, { waitUntil: "commit" });
  await page.waitForFunction(() => document.body && document.body.innerText.trim().length > 0, null, { timeout: 30_000 }).catch(() => undefined);
  await page.waitForTimeout(300);
  await foto(page, rol, pantalla, "cargando");
  const loader = await page.locator("[aria-busy], .animate-pulse").count();
  const blanco = (await page.evaluate(() => document.body.innerText.trim().length)) === 0;
  obs[`cargando ${pantalla}`] = { loaderVisible: loader > 0, pantallaEnBlanco: blanco };
  await redLenta(page, false);
  await esperarQuieta(page);
  await pasarClave(page, rol);
}

for (const rol of ["duenio", "empleado"] as const) {
  test(`estados · ${rol}`, async ({ browser }) => {
    test.setTimeout(900_000);
    const d = leerDatos();
    const ctx = await nuevoContexto(browser, CELU);
    const page = await ctx.newPage();
    const consola = escucharConsola(page);
    const obs: Obs = {};
    await entrarComo(page, rol);

    // ── Cargando ───────────────────────────────────────────────
    const lentas: Array<[string, string]> =
      rol === "duenio"
        ? [["inicio", "/"], ["tubos", "/tubos"], ["cliente-largo", `/clientes/${d.largo}`], ["cobros-mes", "/cobros"], ["avisos", "/avisos"], ["cuenta", `/clientes/${d.largo}?ver=cuenta`]]
        : [["inicio", "/"], ["cliente-largo", `/clientes/${d.largo}`], ["avisos", "/avisos"]];
    for (const [nombre, ruta] of lentas) await cargando(page, rol, nombre, ruta, obs);

    // ── Vacío ──────────────────────────────────────────────────
    const vacias: Array<[string, string]> = [
      ["tubos-busqueda", "/tubos?buscar=ZZZ999"],
      ["cliente-vacio", `/clientes/${d.vacio}`],
      ...(rol === "duenio" ? ([["cliente-vacio-cuenta", `/clientes/${d.vacio}?ver=cuenta`]] as Array<[string, string]>) : []),
      ["camion", "/camion"],
    ];
    for (const [nombre, ruta] of vacias) {
      await page.goto(ruta);
      await pasarClave(page, rol);
      await esperarQuieta(page);
      await foto(page, rol, nombre, "vacio");
      obs[`vacío ${nombre}`] = await revisar(page, false);
    }
    if (rol === "duenio") {
      await page.goto("/clientes");
      await esperarQuieta(page);
      await page.getByRole("searchbox").or(page.getByPlaceholder(/buscar/i)).first().fill("zzzz sin resultado");
      await page.waitForTimeout(600);
      await foto(page, rol, "clientes-busqueda", "vacio");
      obs["vacío clientes-busqueda"] = { texto: (await page.locator("main").innerText()).slice(0, 300) };
    }

    // ── Error: formularios vacíos o inválidos ───────────────────
    const formularios: Array<[string, string, RegExp]> =
      rol === "duenio"
        ? [
            ["factura", `/clientes/${d.largo}/factura`, /guardar factura/i],
            ["pago", `/clientes/${d.largo}/pago`, /guardar pago/i],
            ["cliente-nuevo", "/clientes/nuevo", /guardar/i],
            ["tubo-nuevo", "/tubos/nuevo", /guardar|dar de alta/i],
          ]
        : [["pago", `/clientes/${d.largo}/pago`, /guardar pago|cargar pago/i]];
    for (const [nombre, ruta, boton] of formularios) {
      await page.goto(ruta);
      await pasarClave(page, rol);
      await esperarQuieta(page);
      const b = page.getByRole("button", { name: boton }).filter({ visible: true }).first();
      const hay = await b.count();
      if (hay) await b.click();
      await page.waitForTimeout(700);
      await foto(page, rol, nombre, "error");
      const mensajes = await page.locator("[role=alert], [aria-invalid=true] ~ *, .text-peligro").allInnerTexts();
      obs[`error ${nombre}`] = { boton: hay > 0, mensajes: mensajes.map((m) => m.trim()).filter(Boolean).slice(0, 8) };
    }

    // ── Sin conexión al guardar un pago (§11): conserva lo cargado y reintenta ──
    await page.goto(`/clientes/${d.largo}/pago`);
    await pasarClave(page, rol);
    await esperarQuieta(page);
    await page.getByLabel(/importe/i).first().fill("1234");
    await ctx.setOffline(true);
    await page.getByRole("button", { name: /guardar pago/i }).filter({ visible: true }).first().click();
    await page.waitForTimeout(1500);
    await foto(page, rol, "pago", "sin-conexion");
    const textoOffline = await page.locator("body").innerText();
    const conserva = await page.getByLabel(/importe/i).first().inputValue();
    await ctx.setOffline(false);
    const reintentar = page.getByRole("button", { name: /reintentar|guardar pago/i }).filter({ visible: true }).first();
    await reintentar.click();
    const volvio = await page
      .waitForURL((u) => !u.pathname.endsWith("/pago"), { timeout: 20_000 })
      .then(() => true)
      .catch(() => false);
    obs["sin conexión pago"] = {
      avisa: /sin conexión/i.test(textoOffline),
      conservaImporte: conserva,
      guardaAlReintentar: volvio,
    };

    // ── Sin conexión al navegar ────────────────────────────────
    await page.goto("/");
    await esperarQuieta(page);
    await ctx.setOffline(true);
    await page.goto("/tubos").catch(() => undefined);
    await page.waitForTimeout(1500);
    await foto(page, rol, "navegar", "sin-conexion");
    obs["sin conexión navegar"] = { texto: (await page.locator("body").innerText().catch(() => "")).slice(0, 200) };
    await ctx.setOffline(false);

    // ── Red lenta al guardar: el botón muestra que trabaja y no se puede tocar dos veces ──
    await page.goto(`/clientes/${d.largo}/pago`);
    await pasarClave(page, rol);
    await esperarQuieta(page);
    await page.getByLabel(/importe/i).first().fill("1");
    await redLenta(page, true);
    const guardar = page.getByRole("button", { name: /guardar pago/i }).filter({ visible: true }).first();
    await guardar.click();
    await page.waitForTimeout(400);
    await foto(page, rol, "pago", "guardando");
    const botonOcupado = await page.evaluate(() => {
      const b = Array.from(document.querySelectorAll("button")).find((x) => /guardando|guardar pago/i.test(x.textContent ?? ""));
      return b ? { texto: b.textContent?.trim(), deshabilitado: b.disabled || b.getAttribute("aria-busy") === "true" } : null;
    });
    await redLenta(page, false);
    await page.waitForURL((u) => !u.pathname.endsWith("/pago"), { timeout: 30_000 }).catch(() => undefined);
    await page.waitForTimeout(500);
    await foto(page, rol, "pago", "listo");
    obs["red lenta pago"] = { botonOcupado, confirmacion: (await page.locator("[role=status]").allInnerTexts()).join(" | ").slice(0, 200) };

    obs.consola = [...consola];
    writeFileSync(`${CARPETA.resultados}/estados-${rol}.json`, JSON.stringify(obs, null, 2));
    await ctx.close();
  });
}

test("estados · sin sesión", async ({ browser }) => {
  test.setTimeout(300_000);
  const d = leerDatos();
  const ctx = await nuevoContexto(browser, CELU);
  const page = await ctx.newPage();
  const consola = escucharConsola(page);
  const obs: Obs = {};
  for (const [nombre, ruta] of [
    ["login", "/login"],
    ["recuperar", "/recuperar"],
    ["sin-conexion", "/sin-conexion"],
  ] as const) {
    await page.goto(ruta);
    await esperarQuieta(page);
    await page.screenshot({ path: `${CARPETA.capturas}/anonimo-390-${nombre}-datos.png`, fullPage: true });
    obs[nombre] = { url: page.url(), ...(await revisar(page, true)) };
  }
  // Link público del remito (3.12, 3.13): devuelve solo ese PDF, para mostrar en el navegador; con una letra cambiada, nada.
  const pub = await page.request.get(`/r/${d.token}`);
  const roto = await page.request.get(`/r/${d.token.slice(0, -1)}${d.token.endsWith("x") ? "y" : "x"}`);
  obs["remito público"] = {
    estado: pub.status(),
    tipo: pub.headers()["content-type"],
    disposicion: pub.headers()["content-disposition"],
    esPdf: (await pub.body()).subarray(0, 5).toString() === "%PDF-",
    linkRoto: { estado: roto.status(), texto: (await roto.text()).slice(0, 120) },
  };
  // Login con contraseña equivocada.
  await page.goto("/login");
  await page.getByLabel("Mail o usuario").fill("duenio-prueba");
  await page.getByLabel("Contraseña", { exact: true }).fill("equivocada-123");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: /.+/ }).first()).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: `${CARPETA.capturas}/anonimo-390-login-error.png`, fullPage: true });
  obs["login error"] = (await page.getByRole("alert").allInnerTexts()).filter(Boolean);
  // Login vacío.
  await page.goto("/login");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${CARPETA.capturas}/anonimo-390-login-vacio.png`, fullPage: true });
  obs["login vacío"] = (await page.locator("main").innerText()).slice(0, 300);
  // Rutas privadas sin sesión → a la entrada.
  const privadas = ["/", "/tubos", "/clientes", "/cobros", "/configuracion", `/clientes/${d.largo}`, `/remitos/${d.remito}`];
  obs.privadas = {} as Record<string, string>;
  for (const r of privadas) {
    await page.goto(r);
    (obs.privadas as Record<string, string>)[r] = new URL(page.url()).pathname;
  }
  obs.consola = [...consola];
  writeFileSync(`${CARPETA.resultados}/estados-anonimo.json`, JSON.stringify(obs, null, 2));
  await ctx.close();
});
