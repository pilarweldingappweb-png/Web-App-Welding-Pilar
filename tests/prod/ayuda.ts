import { readFileSync } from "node:fs";
import { expect, test as base, type Page } from "@playwright/test";
import { teclear } from "../e2e/ayuda";
import { ARCHIVO_IDS } from "./global-setup";
import { admin, codigo, numero } from "./qa-test";

export { escribirNumero, pagoEnPasos, teclear } from "../e2e/ayuda";
export { admin, codigo, numero, PREFIJO, NOTA, ESCENARIO, anotar } from "./qa-test";

export type Rol = "duenio" | "empleado";
export const CLAVE: Record<Rol, string> = { duenio: "1958", empleado: "2468" };
export const SESION: Record<Rol, string> = { duenio: ".qa-prod/auth/duenio.json", empleado: ".qa-prod/auth/empleado.json" };

type Ids = { clientes: Record<string, string>; tubos: Record<string, string> };
export const ids = (): Ids => JSON.parse(readFileSync(ARCHIVO_IDS, "utf8")) as Ids;
export const tubo = (n: number) => ids().tubos[String(n)]!;
export const cliente = (n: number) => ids().clientes[String(n)]!;
export const db = admin();

export async function estadoTubo(n: number) {
  return (await db.from("tubos").select("estado, cliente_id, ph_ultima").eq("id", tubo(n)).single()).data;
}

/**
 * Con `rol` el test arranca con la sesión guardada de ese usuario (auth.setup.ts) y junta los errores de
 * consola y los pedidos fallidos de la página (`problemas`), para que cada test pueda exigir cero.
 */
export const test = base.extend<{ rol: Rol; problemas: string[] }>({
  rol: ["duenio", { option: true }],
  storageState: async ({ rol }, usar) => usar(SESION[rol]),
  problemas: async ({ page }, usar) => {
    const lista: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error" && !/favicon|Download the React DevTools|ServiceWorker|access control checks|^TypeError: Load failed$/i.test(m.text())) lista.push(`consola: ${m.text().slice(0, 200)}`);
    });
    // WebKit: un prefetch de Next cortado al navegar sale como "access control checks"; no es un error de la app.
    page.on("pageerror", (e) => {
      if (!/access control checks/.test(e.message)) lista.push(`error: ${e.message.slice(0, 200)}`);
    });
    page.on("response", (r) => {
      if (r.status() >= 500) lista.push(`${r.status()} ${r.url().slice(0, 140)}`);
    });
    await usar(lista);
  },
});
export { expect };

/** Va a la ruta; si la app pide la clave (más de 10 minutos sin uso), la pone. */
export async function ir(page: Page, ruta: string, rol: Rol = "duenio") {
  await page.goto(ruta);
  await pasarClave(page, rol);
}

export async function pasarClave(page: Page, rol: Rol) {
  if (!/\/clave/.test(new URL(page.url()).pathname)) return;
  await teclear(page, CLAVE[rol]);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/clave"), { timeout: 20_000 });
}

export async function esperarQuieta(page: Page) {
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => undefined);
}

export async function firmar(page: Page, nombre: string) {
  await page.getByRole("link", { name: "Terminar y firmar" }).click();
  await expect(page.getByRole("list", { name: "Pasos para cerrar la entrega" })).toBeVisible();
  const caja = await page.locator("canvas").first().boundingBox();
  if (!caja) throw new Error("Sin lienzo de firma");
  await page.mouse.move(caja.x + 30, caja.y + 40);
  await page.mouse.down();
  await page.mouse.move(caja.x + 120, caja.y + 90, { steps: 8 });
  await page.mouse.move(caja.x + 220, caja.y + 50, { steps: 8 });
  await page.mouse.up();
  await page.getByLabel("Nombre de quien recibe").fill(nombre);
  await page.getByRole("button", { name: "Guardar remito" }).click();
  await expect(page.getByRole("heading", { name: "Listo." })).toBeVisible({ timeout: 30_000 });
}

/** "Sí, es acá" recién cuando la pantalla tiene la ubicación. */
export async function siEsAca(page: Page) {
  await expect(page.getByText(/Ubicación guardada/)).toBeVisible();
  await page.getByRole("button", { name: "Sí, es acá" }).click();
}

/** Lugar de QA-TEST Cliente 1 (para que el GPS lo sugiera). */
export const EN_CLIENTE_1 = { latitude: -34.4521, longitude: -58.9013, accuracy: 10 };

/** El lector USB escribe rápido y termina con Enter. */
export async function lectorUsb(page: Page, texto: string) {
  await page.keyboard.type(texto, { delay: 8 });
  await page.keyboard.press("Enter");
}

export const esDesktop = (ancho: number | undefined) => (ancho ?? 0) >= 1024;
export { codigo as codigoQa, numero as numeroQa };
