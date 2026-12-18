import { expect, test } from "./base";

/** Rediseño 18/12: enviar el login vacío marca los dos campos; el aviso de "Cerraste la sesión" es neutro y se va al escribir. */
test("login vacío marca los campos y el aviso de salir se va al escribir", async ({ page }) => {
  await page.goto("/login?motivo=salir");
  await expect(page.getByRole("status").filter({ hasText: "Cerraste la sesión." })).toBeVisible();
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("Escribí tu mail o usuario.")).toBeVisible();
  await expect(page.getByText("Escribí tu contraseña.")).toBeVisible();
  await expect(page.getByLabel("Mail o usuario")).toHaveAttribute("aria-invalid", "true");
  await page.getByLabel("Mail o usuario").fill("a");
  await expect(page.getByText("Cerraste la sesión.")).toHaveCount(0);
});
