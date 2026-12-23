import { db, escribirNumero, expect, ir, test } from "./ayuda";

/** F4 · Alta de tubos nuevos (dueño): desde Escanear entra a "Agregar tubos" con el código ya en la lista. Mobile: 9990050-52; desktop: 9990053-55. */
test("F4 · alta en tanda: desde Escanear, más códigos, repetidos avisados y no se duplica", async ({ page, problemas }, info) => {
  const base = info.project.name === "mobile" ? 9990050 : 9990053;
  const [n1, n2] = [String(base), String(base + 1)];
  await ir(page, "/escanear?censo=1");
  await escribirNumero(page, n1);
  await expect(page.getByText("Este tubo no está cargado")).toBeVisible();
  await page.getByRole("button", { name: "Darlo de alta" }).click();
  await expect(page.getByRole("heading", { name: "Agregar tubos" })).toBeVisible();
  const lista = page.getByRole("list", { name: "Tubos agregados" });
  await expect(lista).toContainText(`${n1}WP`);
  await page.getByRole("button", { name: "Oxígeno" }).click();
  await page.getByLabel(`¿Cuántos m³ tiene? ${n1}WP`).fill("6");
  await page.getByLabel("Fecha de la última prueba hidráulica").fill("2024-05-10");
  const campo = page.getByLabel("O escribí el número grabado o el código");
  await campo.fill(n2);
  await campo.press("Enter");
  await expect(lista).toContainText(`${n2}WP`);
  await campo.fill(n1);
  await campo.press("Enter");
  await expect(page.getByText(`Ya lo agregaste: ${n1}WP.`)).toBeVisible();
  await page.getByRole("button", { name: "Poner 6 m³ en el que falta" }).click();
  await page.getByRole("button", { name: "Guardar 2 tubos" }).click();
  await expect(page.getByText("Listo: 2 tubos dados de alta.")).toBeVisible({ timeout: 20_000 });
  const { data } = await db.from("tubos").select("estado, codigo, capacidad").in("numero_grabado", [n1, n2]);
  expect(data).toHaveLength(2);
  for (const t of data ?? []) expect(t).toMatchObject({ estado: "galpon_lleno", capacidad: "6 m³" });
  // Otra vez el mismo: avisa que ya está cargado.
  await page.getByRole("button", { name: "Agregar otra tanda" }).click();
  await campo.fill(n1);
  await campo.press("Enter");
  await expect(page.getByText(`Ya está cargado: ${n1}WP.`)).toBeVisible();
  expect(problemas).toEqual([]);
});
