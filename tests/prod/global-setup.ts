import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { anotar, cargarQaTest, crearEmpleadoQa } from "./qa-test";

/** Contraseña del usuario QA-TEST Empleado: de QA_TEST_EMPLEADO_CONTRASENA o generada y guardada en .qa-prod (ignorado). */
export const ARCHIVO_CONTRASENA = ".qa-prod/empleado-contrasena";
export const ARCHIVO_IDS = ".qa-prod/ids.json";

export function contrasenaEmpleado(): string {
  if (process.env.QA_TEST_EMPLEADO_CONTRASENA) return process.env.QA_TEST_EMPLEADO_CONTRASENA;
  if (existsSync(ARCHIVO_CONTRASENA)) return readFileSync(ARCHIVO_CONTRASENA, "utf8").trim();
  const nueva = `qa-${randomBytes(9).toString("base64url")}`;
  mkdirSync(".qa-prod", { recursive: true });
  writeFileSync(ARCHIVO_CONTRASENA, nueva);
  return nueva;
}

export default async function setup(): Promise<void> {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // CI
  }
  mkdirSync(".qa-prod", { recursive: true });
  anotar("nota", "inicio de la corrida", { baseURL: process.env.BASE_URL ?? "producción" });
  const ids = await cargarQaTest();
  await crearEmpleadoQa(contrasenaEmpleado());
  writeFileSync(ARCHIVO_IDS, JSON.stringify(ids, null, 2));
}
