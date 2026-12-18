import { codigo, db, escribirNumero, estadoTubo, expect, ir, numero, test } from "./ayuda";
import { EMPLEADO_QA } from "./qa-test";

/** F5 · Camión del empleado QA-TEST: cargar y cerrar el día. Nunca con el dueño (podría tener tubos reales arriba). */
test.use({ rol: "empleado" });

test("F5 · cargar un tubo al camión y cerrar el día bajándolo", async ({ page, problemas }, info) => {
  const n = info.project.name === "mobile" ? 3 : 20;
  // Regla: si el camión del empleado QA-TEST tuviera algo que no es QA-TEST, no se cierra.
  const { data: perfil } = await db.from("profiles").select("id").eq("usuario", EMPLEADO_QA.usuario).single();
  const { data: arriba } = await db.from("tubos").select("numero_grabado").eq("estado", "camion");
  expect((arriba ?? []).filter((t) => !/^99900\d\d$/.test(t.numero_grabado ?? "")), "tubos reales en un camión: no se cierra el día").toEqual([]);
  expect(perfil).toBeTruthy();

  await ir(page, "/camion", "empleado");
  await page.getByRole("link", { name: "Cargar tubos al camión" }).click();
  await escribirNumero(page, numero(n));
  await expect(page.getByText(`${codigo(n)} arriba`, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Listo, terminé de cargar" }).click();
  await expect(page.getByRole("heading", { name: "Tu camión" })).toBeVisible();
  expect((await estadoTubo(n))?.estado).toBe("camion");
  await page.getByRole("link", { name: "Cerrar el día" }).click();
  await escribirNumero(page, numero(n));
  await expect(page.getByText(`${codigo(n)} en el galpón`, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Terminar y cerrar el día" }).click();
  await expect(page.getByRole("heading", { name: /No falta nada\.|Falta/ })).toBeVisible();
  expect((await estadoTubo(n))?.estado).toBe("galpon_lleno");
  expect(problemas).toEqual([]);
});
