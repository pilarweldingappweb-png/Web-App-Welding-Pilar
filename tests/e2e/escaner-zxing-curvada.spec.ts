import { test } from "@playwright/test";
import { camaraCurvada, leer } from "./escaner-ayuda";

/**
 * QA 14/12: etiqueta pegada en el hombro del tubo (foto gas2.jpeg): inclinada 20°, curvada, barras bajas.
 * zxing solo la lee derecha; el escáner prueba la zona del marco girada de a 6°. Ver `escaner-ayuda.ts`.
 */
test.use(camaraCurvada());
test.skip(({ isMobile }) => !isMobile, "Se prueba en el celu");

test("escáner con zxing-wasm (iPhone): lee una etiqueta curvada e inclinada en menos de 3 segundos", async ({ page }) => {
  await leer(page);
});
