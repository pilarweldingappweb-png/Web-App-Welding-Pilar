import { cliente, db, expect, ir, pagoEnPasos, test } from "./ayuda";

/** F10 · Cobros (dueño): factura y pago chicos en QA-TEST Cliente 4, cobro del mes y Excel. */
test.describe.configure({ mode: "serial" });

test("F10 · factura de $100 y pago de $40: queda debiendo $60", async ({ page, problemas }, info) => {
  const id = cliente(4);
  const numero = `9999-9999${info.project.name === "mobile" ? "0001" : "0002"}`;
  await ir(page, `/clientes/${id}/factura`);
  await page.getByLabel("Número de factura").fill(numero);
  await page.getByLabel("Fecha", { exact: true }).fill("2026-12-01");
  await page.getByLabel("Importe").fill("100");
  await page.getByRole("button", { name: "Guardar factura" }).click();
  await expect(page).toHaveURL(/ver=cuenta/);
  await ir(page, `/clientes/${id}/pago`);
  await pagoEnPasos(page, { importe: "40" });
  await page.getByRole("button", { name: "Guardar pago" }).click();
  await expect(page).toHaveURL(/ver=cuenta/);
  const { data: f } = await db.from("facturas").select("importe").eq("cliente_id", id);
  const { data: p } = await db.from("pagos").select("importe").eq("cliente_id", id);
  const saldo = (f ?? []).reduce((s, x) => s + Number(x.importe), 0) - (p ?? []).reduce((s, x) => s + Number(x.importe), 0);
  await expect(page.getByRole("main").getByText(`$${saldo}`, { exact: true }).filter({ visible: true }).first()).toBeVisible();
  // Recordatorio: solo el href.
  const wa = page.getByRole("link", { name: "Recordarle por WhatsApp" });
  if (await wa.count()) await expect(wa).toHaveAttribute("href", /^https:\/\/wa\.me\/5491150009004/);
  expect(problemas).toEqual([]);
});

test("F10 · importe absurdo: no deja guardar", async ({ page }) => {
  await ir(page, `/clientes/${cliente(4)}/pago`);
  await page.getByLabel("Importe").fill("1000000000");
  await page.getByRole("button", { name: "Seguir", exact: true }).click();
  await expect(page.getByText(/más de cien millones/)).toBeVisible();
});

test("F10 · cobro del mes y Excel (solo lectura)", async ({ page, problemas }) => {
  await ir(page, "/cobros");
  await expect(page.getByRole("main")).toContainText(/QA-TEST Cliente 2|QA-TEST Cliente 5/);
  const descarga = page.waitForEvent("download");
  await page.getByRole("link", { name: "Bajar a Excel" }).click();
  const d = await descarga;
  expect(d.suggestedFilename()).toMatch(/\.xlsx$/);
  expect(problemas).toEqual([]);
});
