import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "@playwright/test";
import { crearDatosQA } from "./datos-qa";
import { ARCHIVO_DATOS, CARPETA } from "./ayuda-qa";

test("preparar datos de la revisión", async () => {
  test.setTimeout(120_000);
  mkdirSync(CARPETA.capturas, { recursive: true });
  mkdirSync(CARPETA.resultados, { recursive: true });
  const datos = await crearDatosQA();
  writeFileSync(ARCHIVO_DATOS, JSON.stringify(datos, null, 2));
});
