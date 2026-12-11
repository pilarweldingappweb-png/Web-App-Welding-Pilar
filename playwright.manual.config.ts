import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

/** Capturas del manual del dueño (docs/manual-dueno.md): `pnpm manual:capturas`. */
export default defineConfig({
  ...base,
  testDir: "tests/manual",
  projects: (base.projects ?? []).filter((p) => p.name === "celu"),
  workers: 1,
});
