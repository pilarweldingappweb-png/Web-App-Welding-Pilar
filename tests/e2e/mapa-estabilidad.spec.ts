import { expect, test, type Page } from "./base";
import { hoyAr } from "@/lib/fechas";
import { IDS, clienteAdmin } from "../rls/ayuda";
import { DUENIO, entrarYCrearClave } from "./ayuda";
import { vigilarErrores } from "./errores";

/**
 * Tarea 1: el mapa nunca puede terminar en la pantalla de error de Next.
 * Entra y sale 20 veces, toca los pines, abre y cierra la tarjeta, usa Volver/Adelante,
 * cambia el tamaño y prueba con un cliente sin ubicación.
 */

const admin = clienteAdmin();
const sufijo = String(Date.now()).slice(-6);
const HOY = hoyAr();
const conMapa = `Taller Mapa Estable ${sufijo}`;
const sinMapa = `Herrería Sin Pin ${sufijo}`;
const clientes: string[] = [];
const tubos: string[] = [];

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const { data: cs, error } = await admin
    .from("clientes")
    .insert([
      { nombre: conMapa, lat: -34.46, lng: -58.92, direccion: "Ruta 8 km 51", paga_alquiler: true },
      { nombre: sinMapa, direccion: "Sin número", paga_alquiler: false },
    ])
    .select("id, nombre");
  if (error) throw error;
  for (const c of cs) clientes.push(c.id);
  for (const [i, c] of cs.entries()) {
    const { data: t, error: e } = await admin
      .from("tubos")
      .insert({ codigo: `P95${sufijo}${i}WP`, gas_id: IDS.gasOxigeno, estado: "cliente", cliente_id: c.id, ph_ultima: `${Number(HOY.slice(0, 4)) - 1}-01-01` })
      .select("id")
      .single();
    if (e) throw e;
    tubos.push(t.id);
  }
});

test.afterAll(async () => {
  await admin.from("paradas").delete().in("cliente_id", clientes);
  await admin.from("movimientos").delete().in("tubo_id", tubos);
  await admin.from("tubos").delete().in("id", tubos);
  await admin.from("clientes_alquiler_hist").delete().in("cliente_id", clientes);
  await admin.from("clientes").delete().in("id", clientes);
});

async function esperarMapa(page: Page) {
  await expect(page.locator(".leaflet-container")).toBeVisible();
  await expect(page.locator(".leaflet-marker-icon").first()).toBeVisible();
}

test("el mapa aguanta entrar y salir 20 veces, pines, tarjeta, Volver/Adelante y cambio de tamaño", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Se prueba en el celu; la compu cambia de tamaño dentro del mismo test");
  test.setTimeout(240_000);
  const errores = vigilarErrores(page);
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");

  const menu = page.getByRole("navigation", { name: "Menú principal" });
  for (let i = 0; i < 20; i++) {
    await menu.getByRole("link", { name: "Mapa", exact: true }).click();
    await esperarMapa(page);
    if (i % 2 === 0) await menu.getByRole("link", { name: "Hoy", exact: true }).click();
    else await menu.getByRole("link", { name: "Clientes", exact: true }).click();
    await expect(page.getByRole("main")).toBeVisible();
  }

  // Volver y Adelante del navegador sobre el mapa.
  for (let i = 0; i < 6; i++) {
    await page.goBack();
    await expect(page.getByRole("main")).toBeVisible();
    await page.goForward();
    await expect(page.getByRole("main")).toBeVisible();
  }

  await page.goto("/mapa");
  await esperarMapa(page);
  // Cada pin, y la tarjeta que se abre y se cierra.
  const pines = page.locator(".leaflet-marker-icon");
  const n = Math.min(await pines.count(), 12);
  for (let i = 0; i < n; i++) {
    // Al elegir un pin el mapa se centra en él: "Ver todos" vuelve a mostrar los demás.
    await page.getByRole("button", { name: "Ver todos" }).click();
    await page.waitForTimeout(400);
    // Los pines pueden quedar encimados: se toca cada uno por su cuenta.
    await pines.nth(i).evaluate((el: HTMLElement) => el.click());
    const cerrar = page.getByRole("button", { name: /^Cerrar/ });
    await expect(cerrar).toBeVisible();
    if (i % 3 === 0) await cerrar.click();
  }
  // Con un cliente elegido, salir del mapa mientras se anima.
  await page.getByRole("list", { name: "Clientes con tubos" }).getByRole("button", { name: new RegExp(conMapa) }).click();
  await menu.getByRole("link", { name: "Hoy", exact: true }).click();
  // Que termine de ir a Hoy antes de Volver (una persona no toca las dos cosas en el mismo instante).
  await expect(page).toHaveURL(/\/$/);
  await page.goBack();
  await esperarMapa(page);

  // Cliente sin ubicación: la fila lleva a la ficha, y Volver regresa al mapa entero.
  await page.getByRole("list", { name: "Clientes con tubos" }).getByRole("link", { name: new RegExp(sinMapa) }).click();
  await expect(page).toHaveURL(new RegExp(`/clientes/${clientes[1]}`));
  await page.goBack();
  await esperarMapa(page);

  // Cambio de tamaño: celu → compu → celu, con el mapa abierto.
  for (const v of [{ width: 1440, height: 900 }, { width: 320, height: 640 }, { width: 390, height: 664 }]) {
    await page.setViewportSize(v);
    await esperarMapa(page);
  }
  // Recorrido: mismo mapa, ida y vuelta.
  for (let i = 0; i < 5; i++) {
    await page.goto("/recorrido");
    await expect(page.locator(".leaflet-container")).toBeVisible();
    await menu.getByRole("link", { name: "Mapa", exact: true }).click();
    await esperarMapa(page);
  }
  errores.verificar();
});
