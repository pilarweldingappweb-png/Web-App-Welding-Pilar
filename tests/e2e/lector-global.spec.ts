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
  await page.keyboard.type("P1130291WP", { delay: 10 });
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/tubos\/[0-9a-f-]{36}$/);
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
