import { expect, test } from "./base";
import { DUENIO, entrarYCrearClave } from "./ayuda";

/** QA 18/12 (F-01, F-08): en la compu el lector USB abre el tubo sin clic previo; "/" y Ctrl+K van al buscador. */
test.beforeEach(({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1024, "solo compu");
});

test("el lector USB abre el tubo desde Hoy sin tocar nada antes", async ({ page }) => {
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // El lector escucha recién cuando la página terminó de cargar (hidratación).
  await page.waitForLoadState("networkidle");
  // Como el lector: el Enter sale pegado a la última letra (más de 60 ms de pausa y el código se descarta).
  // Si la página está ocupada, Playwright manda las teclas con pausas y el código llega cortado (con un lector de
  // verdad no pasa: cada tecla trae la hora del teclado): se vuelve a Hoy y se repite.
  await expect(async () => {
    if (!/\/$/.test(page.url())) await page.goto("/");
    await page.keyboard.type("P1130291WP\n", { delay: 10 });
    await expect(page).toHaveURL(/\/tubos\/[0-9a-f-]{36}$/, { timeout: 5000 });
  }).toPass({ timeout: 40_000 });
});

test("escribir despacio sin campo no dispara nada", async ({ page }) => {
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  // Rediseño 18/12: en la compu /clientes abre solo el primer cliente; se espera esa dirección antes de teclear.
  await page.goto("/clientes");
  await page.waitForURL(/\/clientes\/[0-9a-f-]{36}$/);
  const antes = page.url();
  await page.keyboard.type("1130291", { delay: 150 });
  await page.keyboard.press("Enter");
  await page.waitForTimeout(800);
  await expect(page).toHaveURL(antes);
});

test("'/' y Ctrl+K llevan al buscador de arriba", async ({ page }) => {
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  await page.goto("/cobros");
  const buscador = page.locator('header form[role="search"] input');
  await page.keyboard.press("/");
  await expect(buscador).toBeFocused();
  await expect(buscador).toHaveValue("");
  await page.locator("main").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("Control+k");
  await expect(buscador).toBeFocused();
});
