import { rmSync } from "node:fs";
import { test } from "@playwright/test";
import { borrarDatosQA } from "./datos-qa";
import { ARCHIVO_DATOS } from "./ayuda-qa";

test("borrar datos de la revisión", async () => {
  test.setTimeout(120_000);
  await borrarDatosQA();
  rmSync(ARCHIVO_DATOS, { force: true });
});
