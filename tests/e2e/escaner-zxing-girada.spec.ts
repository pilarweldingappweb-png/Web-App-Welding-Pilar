import { test } from "@playwright/test";
import { camara, leer } from "./escaner-ayuda";

/** QA 14/12: escáner del iPhone (zxing-wasm) con la etiqueta de costado. Ver `escaner-ayuda.ts`. */
test.use(camara(true));
test.skip(({ isMobile }) => !isMobile, "Se prueba en el celu");

test("escáner con zxing-wasm (iPhone): lee P1110087WP girada 90° en menos de 3 segundos", async ({ page }) => {
  await leer(page);
});
