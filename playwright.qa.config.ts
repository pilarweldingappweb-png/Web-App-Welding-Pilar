import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

/**
 * Recorrido de la revisión de entrega (docs/QA-ENTREGA.md): `pnpm qa:recorrido`.
 * Saca capturas de cada pantalla, por rol, tamaño y estado, y anota lo que encuentra en docs/qa/resultados.
 * No es parte de la suite: tarda y genera cientos de imágenes.
 */
export default defineConfig({
  ...base,
  testDir: "tests/e2e/recorrido-qa",
  testMatch: /.*\.qa\.ts/,
  workers: 3,
  reporter: [["list"]],
  projects: [
    { name: "preparar", testMatch: /preparar\.qa\.ts/, teardown: "limpiar" },
    { name: "limpiar", testMatch: /limpiar\.qa\.ts/ },
    { name: "recorrido", testMatch: /(recorrido|estados|botones)\.qa\.ts/, dependencies: ["preparar"] },
    { name: "ux", testMatch: /ux\.qa\.ts/, dependencies: ["preparar"] },
    { name: "testeo", testMatch: /(inventario|dobles|flujos)\.qa\.ts/, dependencies: ["preparar"] },
  ],
});
