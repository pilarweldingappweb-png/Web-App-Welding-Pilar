import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

try {
  process.loadEnvFile(".env.local");
} catch {
  // En CI las variables llegan por el entorno.
}

// Tests de RLS (§12.2): pegan contra el proyecto de Supabase con los usuarios de prueba.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  test: {
    include: ["tests/rls/**/*.test.ts"],
    // Semilla de prueba solo mientras corren: ver tests/semilla.ts.
    globalSetup: ["./tests/global-semilla.ts"],
    environment: "node",
    testTimeout: 30_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
