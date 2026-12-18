import { expect, type Page } from "@playwright/test";

/** Ayudas compartidas de los e2e. Usuarios de scripts/usuarios-prueba.ts. */

export function variable(nombre: string): string {
  const v = process.env[nombre];
  if (!v) throw new Error(`Falta ${nombre} en .env.local`);
  return v;
}

export const DUENIO = { usuario: "duenio-prueba", contrasena: () => variable("PRUEBA_CONTRASENA_DUENIO") };
export const EMPLEADO = { usuario: "empleado-prueba", contrasena: () => variable("PRUEBA_CONTRASENA_EMPLEADO") };

export async function entrar(page: Page, usuario: string, contrasena: string) {
  await page.goto("/login");
  await page.getByLabel("Mail o usuario").fill(usuario);
  await page.getByLabel("Contraseña", { exact: true }).fill(contrasena);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  // El login va contra Supabase en la nube: con varios tests a la vez puede tardar.
  await expect(page).toHaveURL(/\/clave/, { timeout: 20_000 });
}

export async function teclear(page: Page, clave: string) {
  for (const d of clave) await page.getByRole("button", { name: d, exact: true }).click();
}

/** Primer ingreso en este dispositivo: crea la clave y entra. */
export async function entrarYCrearClave(page: Page, usuario: string, contrasena: string, clave: string) {
  await entrar(page, usuario, contrasena);
  await expect(page.getByRole("heading", { name: "Creá tu clave." })).toBeVisible();
  await teclear(page, clave);
  await page.getByRole("button", { name: "Seguir" }).click();
  await expect(page.getByRole("heading", { name: "Repetí la clave." })).toBeVisible();
  await teclear(page, clave);
  await page.getByRole("button", { name: "Guardar clave" }).click();
  await expect(page).toHaveURL(/\/$/);
}

/** Entrada manual del número grabado en Escanear o en el escaneo en serie. */
export async function escribirNumero(page: Page, numero: string) {
  const hoja = page.getByRole("dialog", { name: "Escribí el número grabado" });
  // Después de un tubo escrito a mano, el teclado se vuelve a abrir solo para el siguiente.
  await page.waitForTimeout(300);
  if (!(await hoja.isVisible())) await page.getByRole("button", { name: /escribir el número grabado/i }).first().click();
  for (const d of numero) await hoja.getByRole("button", { name: d, exact: true }).click();
  await hoja.getByRole("button", { name: "Buscar tubo" }).click();
  // Si salió bien en una serie o una visita, el teclado se vuelve a abrir con "Listo: …" para el siguiente.
  // Los tests siguen con la pantalla de atrás (contador, "Listo, terminé"): se cierra.
  await page.waitForTimeout(400);
  await hoja.getByRole("status").first().waitFor({ timeout: 2500 }).catch(() => undefined);
  if (await hoja.getByRole("status").first().isVisible()) await page.keyboard.press("Escape");
}

/** Cargar pago en 4 pasos (benchmarking UX 2.5): monto, medio, comprobante y revisar. Deja la pantalla en "Revisá el pago". */
export async function pagoEnPasos(
  page: Page,
  d: { importe: string; medio?: string; cheque?: string; archivo?: { name: string; mimeType: string; buffer: Buffer } },
) {
  await page.getByLabel("Importe").fill(d.importe);
  await page.getByRole("button", { name: "Seguir", exact: true }).click();
  if (d.medio) await page.getByRole("button", { name: d.medio, exact: true }).click();
  if (d.cheque) await page.getByLabel("Fecha de cobro del cheque").fill(d.cheque);
  await page.getByRole("button", { name: "Seguir", exact: true }).click();
  if (d.archivo) {
    await page.locator('input[capture="environment"]').setInputFiles(d.archivo);
    await page.getByRole("button", { name: "Seguir", exact: true }).click();
  } else {
    await page.getByRole("button", { name: "No tengo comprobante" }).click();
  }
  await expect(page.getByRole("heading", { name: "Revisá el pago" })).toBeVisible();
}
