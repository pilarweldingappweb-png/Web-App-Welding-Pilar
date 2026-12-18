import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { clienteAdmin } from "../../rls/ayuda";
import { pagoEnPasos } from "../ayuda";
import { entrarComo, esperarQuieta, leerDatos, nuevoContexto, type Rol } from "./ayuda-qa";

/**
 * Testeo completo, §1: doble toque rápido en los botones que guardan. Nada se tiene que duplicar.
 * Cada caso borra lo que crea (marca "QA Doble") al terminar.
 */

const MARCA = `QA Doble ${Date.now().toString().slice(-6)}`;
const SALIDA = ".playwright-mcp/testeo";
const resultados: Record<string, string> = {};
const admin = clienteAdmin();

async function abrir(browser: import("@playwright/test").Browser, rol: Rol): Promise<Page> {
  const ctx = await nuevoContexto(browser, { nombre: "celu", ancho: 390, alto: 844, celu: true });
  const page = await ctx.newPage();
  await entrarComo(page, rol);
  return page;
}

test.describe.configure({ mode: "serial" });

test.afterAll(async () => {
  mkdirSync(SALIDA, { recursive: true });
  writeFileSync(`${SALIDA}/dobles.json`, JSON.stringify(resultados, null, 2));
  const clientes = ((await admin.from("clientes").select("id").like("nombre", `${MARCA}%`)).data ?? []).map((c) => c.id);
  if (clientes.length) {
    await admin.from("clientes_alquiler_hist").delete().in("cliente_id", clientes);
    await admin.from("clientes").delete().in("id", clientes);
  }
  const tandas = ((await admin.from("tandas").select("id").eq("destino", MARCA)).data ?? []).map((t) => t.id);
  if (tandas.length) {
    await admin.from("tanda_items").delete().in("tanda_id", tandas);
    await admin.from("tandas").delete().in("id", tandas);
  }
});

test("doble toque · Guardar cliente nuevo", async ({ browser }) => {
  const page = await abrir(browser, "duenio");
  await page.goto("/clientes/nuevo");
  await page.getByLabel("Nombre").fill(`${MARCA} cliente`);
  await page.getByRole("button", { name: "No, solo acarreo" }).click();
  await page.getByRole("button", { name: /Guardar/ }).dblclick();
  await page.waitForTimeout(4000);
  const { count } = await admin.from("clientes").select("id", { count: "exact", head: true }).eq("nombre", `${MARCA} cliente`);
  resultados["cliente nuevo"] = `${count} creado(s)`;
  expect(count).toBe(1);
});

test("doble toque · Guardar pago (empleado)", async ({ browser }) => {
  const d = leerDatos();
  const page = await abrir(browser, "empleado");
  const antes = (await admin.from("pagos").select("id", { count: "exact", head: true }).eq("cliente_id", d.largo)).count ?? 0;
  await page.goto(`/clientes/${d.largo}/pago`);
  await pagoEnPasos(page, { importe: "1.234", medio: "Efectivo" });
  await page.getByRole("button", { name: "Guardar pago" }).dblclick();
  await page.waitForTimeout(5000);
  const despues = (await admin.from("pagos").select("id", { count: "exact", head: true }).eq("cliente_id", d.largo)).count ?? 0;
  resultados["pago empleado"] = `${despues - antes} creado(s)`;
  // Lo deja como estaba.
  await admin.from("pagos").delete().eq("cliente_id", d.largo).eq("importe", 1234);
  expect(despues - antes).toBe(1);
});

test("doble toque · Sumar al recorrido (Agregar parada)", async ({ browser }) => {
  const d = leerDatos();
  const page = await abrir(browser, "duenio");
  const { data: cli } = await admin.from("clientes").select("nombre").eq("id", d.vacio).single();
  const antes = (await admin.from("paradas").select("id", { count: "exact", head: true }).eq("cliente_id", d.vacio)).count ?? 0;
  await page.goto("/recorrido");
  await esperarQuieta(page);
  await page.getByRole("button", { name: "Agregar parada" }).click();
  await page.getByLabel("¿Qué cliente?").fill(cli!.nombre.slice(0, 18));
  await page.getByRole("button", { name: new RegExp(cli!.nombre.slice(0, 18)) }).first().click();
  await page.getByRole("button", { name: "Llevar llenos" }).click().catch(() => undefined);
  await page.getByLabel("¿Cuántos tubos?").fill("1").catch(() => undefined);
  await page.getByRole("button", { name: "Sumar al recorrido" }).dblclick();
  await page.waitForTimeout(5000);
  const despues = (await admin.from("paradas").select("id", { count: "exact", head: true }).eq("cliente_id", d.vacio)).count ?? 0;
  resultados["parada"] = `${despues - antes} creada(s)`;
  await admin.from("paradas").delete().eq("cliente_id", d.vacio);
  await admin.from("pedidos").delete().eq("cliente_id", d.vacio);
  expect(despues - antes).toBe(1);
});

test("doble toque · Armar tanda", async ({ browser }) => {
  const page = await abrir(browser, "duenio");
  await page.goto("/tandas/nueva");
  await page.getByLabel("Proveedor o lugar (opcional)").fill(MARCA);
  await page.getByRole("button", { name: "Armar y escanear los tubos" }).dblclick();
  await page.waitForTimeout(5000);
  const { count } = await admin.from("tandas").select("id", { count: "exact", head: true }).eq("destino", MARCA);
  resultados["tanda"] = `${count} creada(s)`;
  expect(count).toBe(1);
});
