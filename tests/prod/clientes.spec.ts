import { cliente, db, expect, ir, test } from "./ayuda";

/** F7 · Clientes (dueño): buscar, ficha, links (solo href) y alta de un cliente QA-TEST. */
test("F7 · buscar un cliente, ver la ficha y revisar Llamar, WhatsApp y Cómo llegar", async ({ page, problemas }) => {
  await ir(page, "/clientes");
  await page.getByLabel(/Buscar cliente/).filter({ visible: true }).first().fill("QA-TEST Cliente 2");
  await page.getByRole("link", { name: /QA-TEST Cliente 2/ }).first().click();
  await expect(page.getByRole("heading", { name: "QA-TEST Cliente 2" })).toBeVisible();
  await expect(page.getByText(/Tiene 2 tubos/).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Llamar" })).toHaveAttribute("href", "tel:+5491150009002");
  await expect(page.getByRole("link", { name: /WhatsApp/ }).first()).toHaveAttribute("href", /^https:\/\/wa\.me\/5491150009002/);
  await expect(page.getByRole("link", { name: "Cómo llegar" })).toHaveAttribute("href", /google\.com\/maps\/dir\/\?api=1&destination=-34\.46/);
  // Sin teléfono ni ubicación: no ofrece links que no andan.
  await ir(page, `/clientes/${cliente(3)}`);
  await expect(page.getByRole("link", { name: "Llamar" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Cómo llegar" })).toHaveCount(0);
  expect(problemas).toEqual([]);
});

test("F7 · cliente nuevo QA-TEST", async ({ page, problemas }, info) => {
  const nombre = `QA-TEST Cliente 9${info.project.name === "mobile" ? 1 : 2}`;
  await ir(page, "/clientes/nuevo");
  await page.getByRole("textbox", { name: "Nombre", exact: true }).fill(nombre);
  await page.getByRole("textbox", { name: /Teléfono/ }).fill("11 5000-9091");
  await page.getByRole("button", { name: "Guardar cliente" }).click();
  await expect(page.getByRole("heading", { name: nombre })).toBeVisible({ timeout: 20_000 });
  const { data } = await db.from("clientes").select("telefono_e164").eq("nombre", nombre);
  expect(data).toHaveLength(1);
  expect(data?.[0]?.telefono_e164).toBe("+5491150009091");
  expect(problemas).toEqual([]);
});

test("F7 · nombre larguísimo: la ficha no se desborda", async ({ page }) => {
  await ir(page, `/clientes/${cliente(5)}`);
  const ancho = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(ancho[0]).toBeLessThanOrEqual(ancho[1]!);
});
