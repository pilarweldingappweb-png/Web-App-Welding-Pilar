import { test } from "@playwright/test";
import { camara, leer } from "./escaner-ayuda";

/** QA 14/12: escáner del iPhone (zxing-wasm) con una etiqueta derecha. Ver `escaner-ayuda.ts`. */
test.use(camara(false));
test.skip(({ isMobile }) => !isMobile, "Se prueba en el celu");

test("escáner con zxing-wasm (iPhone): lee P1110087WP en menos de 3 segundos", async ({ page }) => {
  await leer(page);
});
