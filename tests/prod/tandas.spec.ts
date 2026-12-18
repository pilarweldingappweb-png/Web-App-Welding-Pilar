import { codigo, escribirNumero, estadoTubo, expect, ir, numero, test } from "./ayuda";

/** F6 · Tanda a recarga (dueño): arma, sale y vuelve llena. Mobile: tubo 9; desktop: 10. */
test("F6 · tanda a recarga de punta a punta", async ({ page, problemas }, info) => {
  const n = info.project.name === "mobile" ? 9 : 10;
  const destino = `QA-TEST Recarga ${info.project.name}`;
  await ir(page, "/tandas/nueva");
  await page.getByLabel("Proveedor o lugar (opcional)").fill(destino);
  await page.getByRole("button", { name: "Armar y escanear los tubos" }).click();
  await escribirNumero(page, numero(n));
  await expect(page.getByText(`${codigo(n)} en la tanda`, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Listo, terminé" }).click();
  const tarjeta = page.getByLabel(/A recarga del/).filter({ hasText: destino });
  await expect(tarjeta.getByText("Armando, por salir")).toBeVisible();
  await tarjeta.getByRole("button", { name: "Salió la tanda" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Salió", exact: true }).click();
  await expect(tarjeta.getByText("En recarga y prueba", { exact: true })).toBeVisible();
  expect((await estadoTubo(n))?.estado).toBe("recarga");
  await tarjeta.getByRole("link", { name: "Llegó: escanear al recibir" }).click();
  await escribirNumero(page, numero(n));
  await expect(page.getByText(`${codigo(n)} volvió`, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Listo, terminé" }).click();
  expect((await estadoTubo(n))?.estado).toBe("galpon_lleno");
  expect(problemas).toEqual([]);
});
