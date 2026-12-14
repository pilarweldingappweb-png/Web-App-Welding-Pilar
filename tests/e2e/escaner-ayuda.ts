import { expect, type Page } from "@playwright/test";
import { DUENIO, entrarYCrearClave } from "./ayuda";
import { videoEtiqueta } from "./video-etiqueta";

/**
 * QA 14/12: en el iPhone el escáner no leía nada. Acá Chrome hace de iPhone: sin `BarcodeDetector`
 * nativo (se usa zxing-wasm, como en Safari) y con una cámara falsa que filma una etiqueta P1110087WP.
 * Tiene que leerla en menos de 3 segundos, derecha y de costado.
 */

export const CODIGO = "P1110087WP";

export function camara(girada: boolean) {
  return {
    permissions: ["camera"],
    launchOptions: {
      args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${videoEtiqueta(CODIGO, girada)}`],
    },
  };
}

export async function leer(page: Page) {
  // Como en Safari: sin lector nativo.
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "BarcodeDetector");
  });
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  await page.goto("/escanear?debug=1");
  const panel = page.getByRole("region", { name: "Diagnóstico del escáner" });
  await expect(panel).toContainText("zxing-wasm", { timeout: 15_000 });
  await expect(panel).toContainText(/Lector \(\.wasm\): cargado/, { timeout: 15_000 });
  await expect(panel).toContainText(/Video: \d+ × \d+/);
  const inicio = Date.now();
  await expect(panel).toContainText(`Último resultado: ${CODIGO}`, { timeout: 3_000 });
  const ms = Date.now() - inicio;
  expect(ms).toBeLessThan(3_000);
  // La pantalla reacciona a la lectura: busca el tubo (cargado o no).
  await expect(page.getByText(CODIGO).first()).toBeVisible();
  await expect(page.locator("[data-zona-analizada]")).toBeVisible();
}

