import { expect, test } from "@playwright/test";
import { clienteAdmin } from "../rls/ayuda";
import { DUENIO, EMPLEADO, entrarYCrearClave } from "./ayuda";

/** Pruebas 5.1–5.5 y 5.11 del plan: clientes, condiciones de alquiler, cobro del mes y Excel. */

const admin = clienteAdmin();
const OXIGENO = "00000000-0000-4000-a000-000000000005";
const sufijo = String(Date.now()).slice(-6);
const nombre = `Metalúrgica Cobro ${sufijo}`;
let clienteId = "";
const tubos: string[] = [];

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const { data: c, error } = await admin
    .from("clientes")
    .insert({ nombre, paga_alquiler: true, telefono_e164: "+5491153038409", direccion: "Calle Falsa 123" })
    .select("id")
    .single();
  if (error) throw error;
  clienteId = c.id;
  await admin.from("clientes_alquiler_hist").insert({ cliente_id: clienteId, paga_alquiler: true, desde: "2026-01-01" });
  // Tubo 1: entregado el 15/10, cumple mes el 14/11 (sigue). Tubo 2: entregado el 10/11 (acarreo de noviembre).
  for (const [k, entrega] of [
    [1, "2026-10-15"],
    [2, "2026-11-10"],
  ] as const) {
    const { data: t, error: e } = await admin
      .from("tubos")
      .insert({ codigo: `P95${sufijo}${k}WP`, gas_id: OXIGENO, estado: "cliente", cliente_id: clienteId, ph_ultima: "2024-01-01" })
      .select("id")
      .single();
    if (e) throw e;
    tubos.push(t.id);
    const { data: m } = await admin
      .from("movimientos")
      .insert({ tubo_id: t.id, tipo: "entrega", cliente_id: clienteId, ocurrido_en: `${entrega}T12:00:00-03:00` })
      .select("id")
      .single();
    await admin.from("estadias").insert({ tubo_id: t.id, cliente_id: clienteId, desde: entrega, mov_entrega_id: m?.id });
  }
});

test.afterAll(async () => {
  await admin.from("estadias").delete().in("tubo_id", tubos);
  await admin.from("movimientos").delete().in("tubo_id", tubos);
  await admin.from("tubos").delete().in("id", tubos);
  await admin.from("clientes_alquiler_hist").delete().eq("cliente_id", clienteId);
  await admin.from("clientes").delete().eq("id", clienteId);
});

test.describe("clientes y cobro del mes", () => {
  test.setTimeout(120_000);

  test("5.11 · cobro de noviembre por cliente, detalle y Excel", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/cobros?mes=2026-11");
    await expect(page.getByRole("heading", { name: "Noviembre 2026" })).toBeVisible();
    await expect(page.getByText("No incluye el gas.")).toBeVisible();
    const fila = page.locator("details").filter({ hasText: nombre });
    await expect(fila.getByText("$29.120")).toBeVisible();
    await fila.locator("summary").click();
    await expect(fila.getByText(/mes 1 cumplido el 14\/11/)).toBeVisible();
    await expect(fila.getByText(/10\/11 ·/)).toBeVisible();

    const descarga = page.waitForEvent("download");
    await page.getByRole("link", { name: "Bajar a Excel" }).click();
    expect((await descarga).suggestedFilename()).toBe("cobro-2026-11.xlsx");
  });

  test("5.2, 5.4 y 5.3 · buscar, ver la ficha con alquiler y cambiar la condición", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Se prueba en el celu");
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/clientes");
    await page.getByLabel("Buscar cliente por nombre, dirección o CUIT").fill("herre");
    await expect(page.getByRole("link", { name: /Herrería López/ })).toBeVisible();
    await page.getByLabel("Buscar cliente por nombre, dirección o CUIT").fill(`metalurgica cobro ${sufijo}`);
    await page.getByRole("link", { name: new RegExp(nombre) }).click();

    await expect(page.getByRole("heading", { name: nombre })).toBeVisible();
    await expect(page.getByText(/Paga alquiler · \$22\.680 cada 30 días cumplidos/)).toBeVisible();
    // Cuántos meses lleva depende del día en que corre el test.
    await expect(page.getByText(/\d+ mes(es)? cumplidos? · el próximo se cumple el \d{2}\/\d{2}/).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Llamar" })).toHaveAttribute("href", "tel:+5491153038409");

    await page.getByRole("button", { name: "Cambiar" }).click();
    await page.getByRole("button", { name: "No, solo acarreo" }).click();
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText("No paga alquiler · solo acarreo")).toBeVisible();
    await expect(page.getByText(/Hace \d+ días/).first()).toBeVisible();
    const { data } = await admin.from("clientes_alquiler_hist").select("paga_alquiler").eq("cliente_id", clienteId).order("desde", { ascending: false }).limit(1).single();
    expect(data?.paga_alquiler).toBe(false);
  });

  test("el empleado ve la ficha simple, sin condiciones ni montos", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Se prueba en el celu");
    await entrarYCrearClave(page, EMPLEADO.usuario, EMPLEADO.contrasena(), "2468");
    await page.goto(`/clientes/${clienteId}`);
    await expect(page.getByRole("heading", { name: nombre })).toBeVisible();
    await expect(page.getByText("Tiene 2 tubos")).toBeVisible();
    await expect(page.getByText(/alquiler/i)).toHaveCount(0);
    await page.goto("/cobros");
    await expect(page).toHaveURL(/\/$/);
  });
});
