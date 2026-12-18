import { expect, ir, test } from "./ayuda";

/** 1.10 · Errores: sin conexión, tubo que no existe, link de remito falso. En castellano y sin pantallas rotas. */
test("sin conexión al guardar: avisa en castellano y no pierde lo escrito", async ({ page, context }) => {
  await ir(page, "/clientes/nuevo");
  await page.getByRole("textbox", { name: "Nombre", exact: true }).fill("QA-TEST Cliente sin conexión");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Guardar cliente" }).click();
  const aviso = page.getByRole("alert").filter({ visible: true }).first();
  await expect(aviso).toBeVisible({ timeout: 20_000 });
  const texto = await aviso.innerText();
  expect(texto).not.toMatch(/fetch|network|error:|TypeError|undefined/i);
  await context.setOffline(false);
  await expect(page.getByRole("textbox", { name: "Nombre", exact: true })).toHaveValue("QA-TEST Cliente sin conexión");
});

test("tubo y cliente que no existen: pantalla amable, sin error 500", async ({ page }) => {
  for (const ruta of ["/tubos/00000000-0000-4000-8000-000000000000", "/clientes/00000000-0000-4000-8000-000000000000", "/clientes/no-es-un-id", "/no-existe"]) {
    const r = await page.goto(ruta);
    expect.soft(r?.status() ?? 0, ruta).toBeLessThan(500);
    await expect.soft(page.getByRole("heading").first(), ruta).toBeVisible();
    expect.soft(await page.locator("body").innerText(), ruta).not.toMatch(/Application error|Internal Server Error|digest/i);
  }
});

test("link de remito falso: 404", async ({ request }) => {
  expect((await request.get("/r/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA")).status()).toBe(404);
  expect((await request.get("/r/x")).status()).toBe(404);
});

test("sin sesión: todo lleva a entrar", async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await ctx.newPage();
  for (const ruta of ["/", "/cobros", "/clientes", "/configuracion/usuarios"]) {
    await page.goto(ruta);
    await expect.soft(page, ruta).toHaveURL(/\/(login|entrar)/);
  }
  await ctx.close();
});
