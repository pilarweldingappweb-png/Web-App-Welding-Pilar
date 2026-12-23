import { EN_CLIENTE_1, codigo, escribirNumero, estadoTubo, expect, firmar, ir, numero, siEsAca, test } from "./ayuda";

/** F2 · Retirar vacíos de un cliente (empleado). Mobile: tubo 12; desktop: tubo 13 (los dos en QA-TEST Cliente 1). */
test.use({ rol: "empleado" });

test("F2 · retiro con el cliente sugerido por GPS y firma", async ({ page, context, problemas }, info) => {
  const n = info.project.name === "mobile" ? 12 : 13;
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(EN_CLIENTE_1);
  await ir(page, "/escanear", "empleado");
  await escribirNumero(page, numero(n));
  await expect(page.getByText("Lo tiene QA-TEST Cliente 1")).toBeVisible();
  await page.getByRole("button", { name: /Lo retiro vacío/ }).click();
  await page.getByRole("button", { name: "Sí, lo retiro" }).click();
  await expect(page.getByRole("heading", { name: "¿De dónde lo retirás?" })).toBeVisible();
  await siEsAca(page);
  await firmar(page, "QA-TEST Entrega");
  await expect(page.getByText(`Retiraste el ${codigo(n)} de QA-TEST Cliente 1.`)).toBeVisible();
  expect(["galpon_vacio", "camion"]).toContain((await estadoTubo(n))?.estado);
  expect(problemas).toEqual([]);
});
