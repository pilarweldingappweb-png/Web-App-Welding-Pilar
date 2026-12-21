import { contarTubos } from "@/lib/conteo-tubos";
import { hoyAr } from "@/lib/fechas";
import { cliente, db, expect, ir, test } from "./ayuda";

/** 1.1 · Los números de Hoy, Tubos y la ficha del cliente coinciden con la base. Solo mira. */
test("Hoy: cada recuadro coincide con la base y suman el total", async ({ page }) => {
  const { data } = await db.from("tubos").select("estado, ph_vence").neq("estado", "baja");
  const c = contarTubos(data ?? [], hoyAr());
  await ir(page, "/");
  const cifra = async (href: string) => {
    const t = await page.locator(`a[href="${href}"]`).filter({ visible: true }).first().innerText();
    return Number(/\d+/.exec(t.replace(/\./g, ""))?.[0] ?? NaN);
  };
  expect.soft(await cifra("/tubos?filtro=cliente"), "En clientes").toBe(c.clientes);
  expect.soft(await cifra("/tubos?filtro=galpon_lleno"), "Llenos").toBe(c.llenos);
  expect.soft(await cifra("/tubos?filtro=galpon_vacio"), "Vacíos").toBe(c.vacios);
  expect.soft(await cifra("/tubos?filtro=fuera"), "Afuera").toBe(c.afuera);
  expect.soft(await cifra("/tubos?filtro=camion"), "Camión").toBe(c.camion);
  expect(c.clientes + c.llenos + c.vacios + c.afuera + c.camion).toBe(c.total);
});

test("Ficha del cliente: 'Tiene N tubos' coincide con la base", async ({ page }) => {
  for (const n of [1, 2, 5]) {
    const { count } = await db.from("tubos").select("id", { count: "exact", head: true }).eq("cliente_id", cliente(n)).eq("estado", "cliente");
    await ir(page, `/clientes/${cliente(n)}`);
    await expect.soft(page.getByText(new RegExp(`Tiene ${count} tubos?`)).first(), `cliente ${n}`).toBeVisible();
  }
});

test("Tubos: el filtro 'En clientes' lista la misma cantidad que la base", async ({ page }) => {
  const { count } = await db.from("tubos").select("id", { count: "exact", head: true }).eq("estado", "cliente");
  await ir(page, "/tubos?filtro=cliente");
  await expect(page.getByRole("main")).toContainText(String(count));
});

test("Tubos: tocar cada filtro cambia la lista (no solo el botón marcado)", async ({ page }) => {
  // 21/12: con Next 16.5 el botón quedaba igual y la lista seguía mostrando todos.
  const { data } = await db.from("tubos").select("codigo, estado").neq("estado", "baja");
  await ir(page, "/tubos");
  const visibles = () =>
    page.evaluate(`(() => {
      const filas = [...document.querySelectorAll("main tbody tr, #lista-tubos a")].filter((e) => e.offsetParent !== null);
      return filas.map((e) => e.querySelector(".codigo")?.textContent ?? "");
    })()`) as Promise<string[]>;
  for (const [boton, estado] of [["En clientes", "cliente"], ["Llenos", "galpon_lleno"], ["Vacíos", "galpon_vacio"]] as const) {
    await page.getByRole("button", { name: new RegExp(`^${boton}`) }).filter({ visible: true }).first().click();
    await expect(page.getByRole("button", { name: new RegExp(`^${boton}`), pressed: true }).filter({ visible: true }).first()).toBeVisible();
    const deEseEstado = new Set((data ?? []).filter((t) => t.estado === estado).map((t) => t.codigo));
    await expect.poll(async () => (await visibles()).every((c) => deEseEstado.has(c)), boton).toBe(true);
    expect.soft((await visibles()).length, boton).toBe(Math.min(10, deEseEstado.size));
  }
  // Volver a "Todos" muestra de nuevo de todo.
  await page.getByRole("button", { name: /^Todos/ }).filter({ visible: true }).first().click();
  await expect.poll(async () => (await visibles()).length).toBe(Math.min(10, (data ?? []).length));
});
