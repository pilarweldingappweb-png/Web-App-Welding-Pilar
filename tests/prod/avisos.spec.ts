import { codigo, db, expect, ir, test, tubo } from "./ayuda";

/** F9 · Avisos (dueño): parados, prueba por vencer y vencida de los tubos QA-TEST; posponer uno. */
test.describe.configure({ mode: "serial" });

test("F9 · Avisos muestra los QA-TEST que corresponden", async ({ page, problemas }) => {
  await ir(page, "/avisos");
  const parados = page.getByRole("region", { name: /Parados hace más de/ });
  const pospuestos = new Set(((await db.from("avisos_pospuestos").select("tubo_id")).data ?? []).map((p) => p.tubo_id));
  for (const n of [11, 15, 16].filter((k) => !pospuestos.has(tubo(k)))) await expect.soft(parados.getByRole("listitem").filter({ hasText: codigo(n) }), `parado ${codigo(n)}`).toBeVisible();
  // 12 (10 días), 13 (25) y 14 (40) no están parados.
  for (const n of [12, 13, 14]) await expect.soft(parados.getByRole("listitem").filter({ hasText: codigo(n) })).toHaveCount(0);
  await expect.soft(page.getByRole("main").getByText(codigo(7)).first(), "prueba por vencer").toBeVisible();
  await expect.soft(page.getByRole("main").getByText(codigo(8)).first(), "prueba vencida").toBeVisible();
  expect(problemas).toEqual([]);
});

test("F9 · posponer 7 días saca el aviso", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile", "Una vez alcanza: escribe en la base");
  await ir(page, "/avisos");
  const parados = page.getByRole("region", { name: /Parados hace más de/ });
  const fila = parados.getByRole("listitem").filter({ hasText: codigo(16) });
  await fila.getByRole("button", { name: /^Más opciones/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Posponer 7 días" }).click();
  await expect(parados.getByRole("listitem").filter({ hasText: codigo(16) })).toHaveCount(0);
  const { data } = await db.from("avisos_pospuestos").select("tubo_id").eq("tubo_id", tubo(16));
  expect(data).toHaveLength(1);
});
