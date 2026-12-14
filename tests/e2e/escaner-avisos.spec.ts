import { expect, test } from "@playwright/test";
import { DUENIO, entrarYCrearClave } from "./ayuda";

/**
 * QA 14/12: el escáner leía, pero hasta que el lector estaba listo no se veía nada y parecía que no andaba.
 * Con una cámara que no filma ninguna etiqueta, la pantalla tiene que decir en qué está.
 */
test.use({
  permissions: ["camera"],
  launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] },
});
test.skip(({ isMobile }) => !isMobile, "Se prueba en el celu");

test("escáner: avisa mientras se prepara y después «Buscando el código…»", async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "BarcodeDetector");
  });
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  await page.goto("/escanear");
  const aviso = page.getByRole("status").filter({ hasText: /Abriendo la cámara|Preparando el lector|Buscando el código/ });
  await expect(aviso).toBeVisible();
  await expect(page.getByText("Buscando el código…")).toBeVisible({ timeout: 15_000 });
});
