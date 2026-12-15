import { expect, test, type Page } from "@playwright/test";
import { DUENIO, entrarYCrearClave } from "./ayuda";

/**
 * 15/12 (iPhone): escribir el número a mano y después «Escanear otro» o «Dar de alta este tubo».
 * El código es el de las etiquetas reales: 1383626WP, sin la P. No se guarda nada.
 */
const NUMERO = "9383626";

async function abrirManual(page: Page) {
  await page.getByRole("button", { name: /escribir el número grabado/i }).first().click();
  await expect(page.getByRole("dialog", { name: "Escribí el número grabado" })).toBeVisible();
}

async function verNoCargado(page: Page, codigo: string) {
  const tarjeta = page.getByText("Este tubo no está cargado.");
  await expect(tarjeta).toBeVisible();
  await expect(page.getByText(codigo, { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();
}

test("número a mano: escanear otro, con letras y dar de alta", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Se prueba en el celu");
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  await page.goto("/escanear");

  // Con el teclado de números.
  await abrirManual(page);
  const hoja = page.getByRole("dialog");
  for (const d of NUMERO) await hoja.getByRole("button", { name: d, exact: true }).click();
  await hoja.getByRole("button", { name: "Buscar tubo" }).click();
  await verNoCargado(page, NUMERO);

  // «Escanear otro» vuelve a la cámara.
  await page.getByRole("button", { name: "Escanear otro" }).click();
  await expect(page.getByText("Este tubo no está cargado.")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /escribir el número grabado/i }).first()).toBeVisible();

  // Con letras, como dice la etiqueta, con el teclado del celu y Enter.
  await abrirManual(page);
  await hoja.getByRole("button", { name: "¿Tiene letras? Escribí el código completo" }).click();
  const campo = hoja.getByLabel("Código del tubo");
  await campo.fill(`${NUMERO}wp`);
  await campo.press("Enter");
  await verNoCargado(page, `${NUMERO}WP`);

  // «Dar de alta este tubo» abre el alta con el código y el número grabado ya puestos.
  await page.getByRole("button", { name: "Dar de alta este tubo" }).click();
  await expect(page).toHaveURL(new RegExp(`/tubos/nuevo\\?codigo=${NUMERO}WP`));
  await expect(page.getByLabel(/Número grabado/).first()).toHaveValue(NUMERO);
});
