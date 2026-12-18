import { cliente, db, expect, ir, pagoEnPasos, test } from "./ayuda";

/** 1.10 · Doble toque en "Guardar": se guarda una sola vez. */
test("doble toque en Guardar cliente: un solo cliente", async ({ page }, info) => {
  const nombre = `QA-TEST Cliente 8${info.project.name === "mobile" ? 1 : 2}`;
  await ir(page, "/clientes/nuevo");
  await page.getByRole("textbox", { name: "Nombre", exact: true }).fill(nombre);
  await page.getByRole("button", { name: "Guardar cliente" }).dblclick();
  await expect(page.getByRole("heading", { name: nombre })).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(2000);
  expect((await db.from("clientes").select("id").eq("nombre", nombre)).data).toHaveLength(1);
});

test("doble toque en Guardar pago: un solo pago", async ({ page }, info) => {
  const id = cliente(3);
  const antes = (await db.from("pagos").select("id").eq("cliente_id", id)).data?.length ?? 0;
  await ir(page, `/clientes/${id}/pago`);
  await pagoEnPasos(page, { importe: info.project.name === "mobile" ? "11" : "12" });
  await page.getByRole("button", { name: "Guardar pago" }).dblclick();
  const igual = page.getByRole("button", { name: "Guardar igual" });
  if (await igual.isVisible({ timeout: 2000 }).catch(() => false)) await igual.dblclick();
  await expect(page).toHaveURL(/ver=cuenta/, { timeout: 20_000 });
  await page.waitForTimeout(2000);
  expect((await db.from("pagos").select("id").eq("cliente_id", id)).data).toHaveLength(antes + 1);
});
