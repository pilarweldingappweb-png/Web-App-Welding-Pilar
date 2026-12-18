import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { DUENIO, entrar, teclear } from "../e2e/ayuda";
import { contrasenaEmpleado } from "./global-setup";
import { EMPLEADO_QA } from "./qa-test";
import { CLAVE, SESION, type Rol } from "./ayuda";

/** Entra una vez con cada usuario, crea la clave de 4 números y guarda la sesión (storageState). */
const USUARIOS: Record<Rol, () => { usuario: string; contrasena: string }> = {
  duenio: () => ({ usuario: DUENIO.usuario, contrasena: DUENIO.contrasena() }),
  empleado: () => ({ usuario: EMPLEADO_QA.usuario, contrasena: contrasenaEmpleado() }),
};

for (const rol of ["duenio", "empleado"] as const) {
  test(`sesión · ${rol}`, async ({ page }) => {
    mkdirSync(".qa-prod/auth", { recursive: true });
    const u = USUARIOS[rol]();
    await entrar(page, u.usuario, u.contrasena);
    await expect(page.getByRole("heading", { name: "Creá tu clave." })).toBeVisible();
    await teclear(page, CLAVE[rol]);
    await page.getByRole("button", { name: "Seguir" }).click();
    await teclear(page, CLAVE[rol]);
    await page.getByRole("button", { name: "Guardar clave" }).click();
    await expect(page).toHaveURL(/\/$/, { timeout: 30_000 });
    await page.context().storageState({ path: SESION[rol] });
  });
}
