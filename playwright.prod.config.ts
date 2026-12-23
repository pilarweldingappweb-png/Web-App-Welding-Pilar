import { defineConfig, devices } from "@playwright/test";

/**
 * Suite contra PRODUCCIÓN con datos QA-TEST (testeo final, 18/12/2026). Ver tests/prod/README.md.
 *
 *   npx playwright test -c playwright.prod.config.ts
 *
 * - BASE_URL: por defecto la URL de producción. Se puede apuntar a un preview con BASE_URL=https://….
 * - globalSetup carga los datos QA-TEST (clientes "QA-TEST …", tubos 9990001–9990099) y el usuario
 *   QA-TEST Empleado; globalTeardown borra TODO lo QA-TEST siempre, aunque un test falle.
 * - Ningún test toca datos reales ni manda mensajes (WhatsApp, Llamar y Cómo llegar se revisan por su href).
 */
try {
  process.loadEnvFile(".env.local");
} catch {
  // En CI las variables llegan por el entorno.
}

const BASE_URL = process.env.BASE_URL ?? "https://webapp-weldingpilar.vercel.app";

/**
 * El punto de control de seguridad de Vercel frena a Chrome automático sin ventana después de muchas visitas
 * ("No se pudo verificar tu navegador", 18/12/2026). QA_MOTOR=webkit corre compu y tablet con Safari automático.
 */
const motor = process.env.QA_MOTOR === "webkit" ? { browserName: "webkit" as const } : {};

const comunes = {
  baseURL: BASE_URL,
  locale: "es-AR",
  timezoneId: "America/Argentina/Buenos_Aires",
  ...motor,
  trace: "retain-on-failure" as const,
  screenshot: "only-on-failure" as const,
};

/** Los flujos que guardan corren en mobile y desktop; lo que solo mira, en todos los tamaños. */
const FLUJOS = /(entrega|retiro|camion|tandas|alta-tubos|tubo-cliente|clientes|recorrido|avisos|cobros|configuracion-permisos|doble-envio|errores|facturas-pdf)\.spec\.ts/;
const MIRAR = /(consistencia|responsive|desktop)\.spec\.ts/;

export default defineConfig({
  testDir: "tests/prod",
  outputDir: "test-results-prod",
  globalSetup: "./tests/prod/global-setup.ts",
  globalTeardown: "./tests/prod/global-teardown.ts",
  // Un solo navegador a la vez: los flujos comparten los datos QA-TEST y la base de producción.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report-prod" }], ["json", { outputFile: "test-results-prod/resultado.json" }]],
  use: comunes,
  projects: [
    { name: "auth", testMatch: /auth\.setup\.ts/, use: { ...devices["Desktop Chrome"], ...motor } },
    {
      name: "mobile",
      dependencies: ["auth"],
      testMatch: [FLUJOS, MIRAR],
      use: { ...devices["iPhone 13"], ...comunes, viewport: { width: 390, height: 844 } },
    },
    {
      // Capturas de los manuales en PDF: solo con --project=manual (no corre en la suite común).
      name: "manual",
      dependencies: ["auth"],
      testMatch: /manual\.spec\.ts/,
      use: { ...devices["iPhone 13"], ...comunes, viewport: { width: 390, height: 844 } },
    },
    {
      // Videos de cómo se usa: solo con --project=video.
      name: "video",
      dependencies: ["auth"],
      testMatch: /video\.spec\.ts/,
    },
    {
      name: "mobile-chico",
      dependencies: ["auth"],
      testMatch: MIRAR,
      use: { ...devices["Desktop Chrome"], ...comunes, viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
    },
    {
      name: "tablet",
      dependencies: ["auth"],
      testMatch: MIRAR,
      use: { ...devices["Desktop Chrome"], ...comunes, viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true },
    },
    {
      name: "desktop",
      dependencies: ["auth"],
      testMatch: [FLUJOS, MIRAR],
      use: { ...devices["Desktop Chrome"], ...comunes, viewport: { width: 1280, height: 800 } },
    },
    {
      name: "desktop-xl",
      dependencies: ["auth"],
      testMatch: MIRAR,
      use: { ...devices["Desktop Chrome"], ...comunes, viewport: { width: 1920, height: 1080 } },
    },
  ],
});
