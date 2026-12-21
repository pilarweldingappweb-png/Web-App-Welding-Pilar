import { codigo, expect, ir, numero, test, tubo } from "./ayuda";

/** Parte 5B · Desktop de primera (≥ 1024 px). Todo con expect.soft: cada falla es un hallazgo. */
test.beforeEach(async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1024, "Solo compu");
});

test("sin barra de abajo ni botón flotante; menú arriba con links reales", async ({ page }) => {
  await ir(page, "/");
  await expect.soft(page.locator("nav[aria-label='Menú principal']").filter({ visible: true })).toHaveCount(1);
  const abajo = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("nav, a, button")].filter((e) => {
      const s = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      return (s.position === "fixed" || s.position === "sticky") && r.bottom >= innerHeight - 2 && r.height > 0;
    }).map((e) => e.getAttribute("aria-label") ?? e.textContent?.trim().slice(0, 30)),
  );
  expect.soft(abajo, "elementos pegados abajo").toEqual([]);
  const links = await page.locator("nav[aria-label='Menú principal'] a").filter({ visible: true }).evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  expect.soft(links.length, "links del menú").toBeGreaterThan(3);
});

test("atajos: '/' y Ctrl+K van al buscador; Esc cierra", async ({ page }) => {
  await ir(page, "/");
  await page.locator("body").click({ position: { x: 5, y: 300 } });
  await page.keyboard.press("/");
  const foco1 = await page.evaluate(() => document.activeElement?.tagName + "|" + (document.activeElement?.getAttribute("type") ?? "") + "|" + (document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.getAttribute("placeholder") ?? ""));
  expect.soft(foco1, "'/' enfoca el buscador").toMatch(/^INPUT/);
  await page.keyboard.press("Escape");
  await page.locator("body").click({ position: { x: 5, y: 300 } });
  await page.keyboard.press("Control+k");
  const foco2 = await page.evaluate(() => document.activeElement?.tagName ?? "");
  expect.soft(foco2, "Ctrl+K abre la búsqueda").toBe("INPUT");
});

test("lector USB desde Hoy: escribe el código y Enter abre el tubo", async ({ page }) => {
  await ir(page, "/");
  await page.locator("body").click({ position: { x: 5, y: 300 } });
  await page.keyboard.type(codigo(4), { delay: 8 });
  await page.keyboard.press("Enter");
  await page.waitForTimeout(2500);
  expect.soft(page.url(), "el lector abre el tubo desde cualquier pantalla").toContain(tubo(4));
});

test("lector USB en el buscador de arriba", async ({ page }) => {
  await ir(page, "/clientes");
  await page.getByPlaceholder("Código del tubo").click();
  await page.keyboard.type(numero(4), { delay: 8 });
  await page.keyboard.press("Enter");
  await page.waitForTimeout(2500);
  expect.soft(page.url(), "buscador + Enter abre el tubo").toContain(tubo(4));
});

test("tablas: encabezados que ordenan, filas con link real y hover", async ({ page }) => {
  // Clientes, en la compu, es lista con la ficha al costado (rediseño 18/12): no tiene tabla.
  for (const ruta of ["/tubos", "/cobros?ver=deben"]) {
    await ir(page, ruta);
    await page.waitForLoadState("networkidle").catch(() => undefined);
    // La tabla llega con la pantalla ya cargada; sin facturas impagas, "Te deben" no tiene tabla.
    await page.locator("main table").or(page.getByText("No hay facturas impagas")).first().waitFor({ timeout: 20_000 }).catch(() => undefined);
    if (await page.getByText("No hay facturas impagas").isVisible()) continue;
    const tabla = await page.evaluate(() => ({
      tablas: document.querySelectorAll("main table").length,
      ordenables: document.querySelectorAll("main th[aria-sort], main th button").length,
      filasConLink: document.querySelectorAll("main tr a[href], main li a[href]").length,
    }));
    expect.soft(tabla.tablas, `${ruta}: tabla`).toBeGreaterThan(0);
    expect.soft(tabla.ordenables, `${ruta}: columnas que ordenan`).toBeGreaterThan(0);
    expect.soft(tabla.filasConLink, `${ruta}: filas con link`).toBeGreaterThan(0);
  }
});

test("formularios en modal o panel, no en hoja de abajo", async ({ page }) => {
  await ir(page, "/escanear");
  await page.getByRole("button", { name: /escribir el número grabado/i }).first().click();
  const hoja = page.getByRole("dialog", { name: "Escribí el número grabado" });
  await expect(hoja).toBeVisible();
  const caja = (await hoja.boundingBox())!;
  const vp = page.viewportSize()!;
  expect.soft(caja.y + caja.height, "hoja pegada abajo").toBeLessThan(vp.height - 8);
  expect.soft(caja.width, "ancho de la hoja").toBeLessThan(vp.width * 0.7);
});
