import { defineConfig, devices } from "@playwright/test";

try {
  process.loadEnvFile(".env.local");
} catch {
  // En CI las variables llegan por el entorno.
}

const PUERTO = Number(process.env.PUERTO ?? 3100);

export default defineConfig({
  testDir: "tests/e2e",
  // Semilla de prueba (ids fijos) solo mientras corren los tests: ver tests/semilla.ts.
  globalSetup: "./tests/global-semilla.ts",
  fullyParallel: true,
  // Un solo proyecto de Supabase en la nube para todos: más de 3 a la vez satura el login.
  workers: 3,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  // Los logins van contra Supabase en la nube: con varios en paralelo, 5 s se queda corto.
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${PUERTO}`,
    locale: "es-AR",
    timezoneId: "America/Argentina/Buenos_Aires",
    trace: "retain-on-failure",
  },
  // §12.3: proyectos celu (390×844, táctil), iphone (Safari, 390×844) y compu (1440×900).
  projects: [
    {
      name: "celu",
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      // iPhone (15/12): Safari (WebKit) tiene sus propias fallas; el celu de Chrome no las muestra.
      // Sin las pruebas de la cámara falsa, que solo existen en Chrome.
      name: "iphone",
      testIgnore: [/escaner-(zxing|avisos)/, /zz-safari/],
      use: {
        ...devices["iPhone 13"],
        viewport: { width: 390, height: 844 },
      },
    },
    {
      name: "compu",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: {
    command: `pnpm build && pnpm start -p ${PUERTO}`,
    url: `http://localhost:${PUERTO}`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
});
