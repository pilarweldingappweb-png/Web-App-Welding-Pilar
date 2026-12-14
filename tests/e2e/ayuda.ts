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
  await page.getByRole("button", { name: /escribir el número grabado/i }).first().click();
  const hoja = page.getByRole("dialog");
  for (const d of numero) await hoja.getByRole("button", { name: d, exact: true }).click();
  await hoja.getByRole("button", { name: "Buscar tubo" }).click();
}
