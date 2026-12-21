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
