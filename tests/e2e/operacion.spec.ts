import { expect, test } from "./base";
import { randomUUID } from "node:crypto";
import { clienteAdmin, clienteComo } from "../rls/ayuda";
import { borrarTandasDelTest, idsDeTandas } from "../limpieza";

let tandasPrevias = new Set<string>();
import { DUENIO, entrarYCrearClave, escribirNumero } from "./ayuda";

/** Pruebas 4.1–4.14 y 2.18 del plan: hoja de vida, tandas y camión, en el celu. */

const OXIGENO = "00000000-0000-4000-a000-000000000005";
const sufijo = String(Date.now()).slice(-6);
const n = (k: number) => `96${sufijo}${k}`;
const codigo = (k: number) => `P${n(k)}WP`;
const admin = clienteAdmin();
const tubos: string[] = [];
let clienteId = "";
const clienteNombre = `Taller Operación ${sufijo}`;

function dentroDe(dias: number): string {
  const d = new Date(Date.now() + dias * 86_400_000);
  return d.toISOString().slice(0, 10);
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  tandasPrevias = await idsDeTandas(admin);
  const { data: c, error } = await admin.from("clientes").insert({ nombre: clienteNombre }).select("id").single();
  if (error) throw error;
  clienteId = c.id;
  // 1: historial y prueba por vencer (vence en 20 días). 2–3: vacíos para la tanda. 4–5: llenos para el camión.
  const filas = [
    { k: 1, estado: "galpon_lleno" as const, ph: `${Number(dentroDe(20).slice(0, 4)) - 5}${dentroDe(20).slice(4)}` },
    { k: 2, estado: "galpon_vacio" as const, ph: "2024-01-01" },
    { k: 3, estado: "galpon_vacio" as const, ph: "2024-01-01" },
    { k: 4, estado: "galpon_lleno" as const, ph: "2024-01-01" },
    { k: 5, estado: "galpon_lleno" as const, ph: "2024-01-01" },
  ];
  for (const f of filas) {
    const { data, error: e } = await admin
      .from("tubos")
      .insert({ codigo: codigo(f.k), numero_grabado: n(f.k), gas_id: OXIGENO, capacidad: "6 m³", estado: f.estado, ph_ultima: f.ph })
      .select("id")
      .single();
    if (e) throw e;
    tubos.push(data.id);
  }
  // Historial del tubo 1: entrega con ubicación y retiro.
  const duenio = await clienteComo("duenio");
  for (const tipo of ["entrega", "retiro"] as const) {
    const { error: e } = await duenio.rpc("registrar_movimiento", {
      p_tubo: tubos[0]!,
      p_tipo: tipo,
      p_cliente: clienteId,
      p_lat: -34.45,
      p_lng: -58.91,
      p_precision: 10,
      // La prueba vence en 20 días: la entrega pide confirmar (QA 13/12).
      p_confirmado: true,
      p_idempotency: randomUUID(),
    });
    if (e) throw e;
  }
});

test.afterAll(async () => {
  const { data: items } = await admin.from("tanda_items").select("tanda_id").in("tubo_id", tubos);
  const tandas = [...new Set((items ?? []).map((i) => i.tanda_id))];
  await admin.from("tanda_items").delete().in("tubo_id", tubos);
  await admin.from("estadias").delete().in("tubo_id", tubos);
  await admin.from("movimientos").delete().in("tubo_id", tubos);
  await admin.from("tubos").delete().in("id", tubos);
  await borrarTandasDelTest(admin, tandas, tandasPrevias);
  await admin.from("clientes_alquiler_hist").delete().eq("cliente_id", clienteId);
  await admin.from("clientes").delete().eq("id", clienteId);
});

test.describe("operación", () => {
  test.skip(({ isMobile }) => !isMobile, "Se prueba en el celu");
  test.setTimeout(120_000);

  test("4.1–4.4 y 2.18 · hoja de vida: historial, mapa, prueba por vencer, cambio de fecha y baja", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/tubos");
    await page.getByLabel("Buscar tubo, cliente o gas").fill(n(1));
    await page.getByRole("link", { name: new RegExp(codigo(1)) }).click();

    await expect(page.getByRole("heading", { name: codigo(1) })).toBeVisible();
    await expect(page.getByText(`Entregado en ${clienteNombre}`)).toBeVisible();
    await expect(page.getByText(`Retirado vacío de ${clienteNombre}`)).toBeVisible();
    await expect(page.getByRole("link", { name: "Ver en el mapa" }).first()).toHaveAttribute("href", /query=-34\.45,-58\.91/);
    await expect(page.getByText(/Por vencer: faltan (19|20|21) días/)).toBeVisible();

    await page.getByRole("button", { name: "Cambiar fecha de prueba" }).click();
    await page.getByLabel("Fecha de la última prueba hidráulica").fill("2022-01-15");
    await page.getByLabel("Motivo del cambio (opcional)").fill("Estaba mal cargada");
    await page.getByRole("button", { name: "Guardar fecha" }).click();
    await expect(page.getByText(/Próxima: 15\/01\/2027/)).toBeVisible();
    await expect(page.getByText(/Fecha de prueba cambiada/)).toBeVisible();
    await expect(page.getByText(/Estaba mal cargada/)).toBeVisible();

    await page.getByRole("button", { name: "Dar de baja" }).click();
    await page.getByLabel("Motivo (opcional)", { exact: true }).fill("Válvula rota");
    await page.getByRole("button", { name: "Dar de baja" }).last().click();
    await expect(page.getByText("Dado de baja: Válvula rota")).toBeVisible();
  });

  test("4.6–4.8 · tanda a recarga: salen 2, vuelve 1 y avisa cuál falta", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/tandas/nueva");
    await page.getByLabel("Proveedor o lugar (opcional)").fill(`Gases ${sufijo}`);
    await page.getByRole("button", { name: "Armar y escanear los tubos" }).click();
    await expect(page.getByRole("heading", { name: /A recarga: escaneá cada tubo/ })).toBeVisible();
    await escribirNumero(page, n(2));
    await expect(page.getByText(`${codigo(2)} en la tanda`, { exact: true })).toBeVisible();
    await escribirNumero(page, n(3));
    await expect(page.getByText("2 en la tanda")).toBeVisible();
    await page.getByRole("button", { name: "Listo, terminé" }).click();

    const tarjeta = page.getByLabel(/A recarga del/).filter({ hasText: `Gases ${sufijo}` });
    await expect(tarjeta.getByText(codigo(2))).toBeVisible();
    // QA 13/12: mientras se arma no ofrece "Llegó"; después de "Ya salió", no acepta tubos nuevos.
    await expect(tarjeta.getByText("Armando, por salir")).toBeVisible();
    await expect(tarjeta.getByRole("link", { name: /Llegó/ })).toHaveCount(0);
    await tarjeta.getByRole("button", { name: "Salió la tanda" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Salió", exact: true }).click();
    await expect(tarjeta.getByText("En recarga", { exact: true })).toBeVisible();
    await expect(tarjeta.getByRole("link", { name: "Sumar tubos" })).toHaveCount(0);
    await tarjeta.getByRole("link", { name: "Llegó: escanear al recibir" }).click();
    await escribirNumero(page, n(2));
    await expect(page.getByText(`${codigo(2)} volvió`, { exact: true })).toBeVisible();
    await expect(page.getByText("Volvieron 1 de 2")).toBeVisible();
    await page.getByRole("button", { name: "Listo, terminé" }).click();
    await expect(page.getByLabel(/A recarga del/).filter({ hasText: `Gases ${sufijo}` }).getByText(`Falta volver el ${codigo(3)}`)).toBeVisible();

    const { data } = await admin.from("tubos").select("id, estado").in("id", [tubos[1]!, tubos[2]!]);
    expect(data?.find((t) => t.id === tubos[1])?.estado).toBe("galpon_lleno");
    expect(data?.find((t) => t.id === tubos[2])?.estado).toBe("recarga");
  });

  test("4.11, 4.13 y 4.14 · camión: cargar 2, bajar 1 y cerrar el día con faltante", async ({ page }) => {
    // Con el dueño: una jornada abierta del empleado cambiaría los retiros de flujo.spec.
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/camion");
    await page.getByRole("link", { name: "Cargar tubos al camión" }).click();
    await escribirNumero(page, n(4));
    await expect(page.getByText(`${codigo(4)} arriba`, { exact: true })).toBeVisible();
    await escribirNumero(page, n(5));
    await expect(page.getByText("2 cargados")).toBeVisible();
    await page.getByRole("button", { name: "Listo, terminé de cargar" }).click();

    await expect(page.getByRole("heading", { name: "Tu camión" })).toBeVisible();
    await expect(page.getByText(codigo(4)).first()).toBeVisible();
    await expect(page.getByText(codigo(5)).first()).toBeVisible();
    await page.getByRole("link", { name: "Cerrar el día" }).click();
    await escribirNumero(page, n(4));
    await expect(page.getByText(`${codigo(4)} en el galpón`, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Terminar y cerrar el día" }).click();
    await page.getByRole("button", { name: "Cerrar igual" }).click();
    await expect(page.getByRole("heading", { name: /Falta/ })).toBeVisible();
    await expect(page.getByRole("main").getByText(codigo(5)).first()).toBeVisible();

    const { data: j } = await admin
      .from("jornadas_camion")
      .select("id, faltantes")
      .eq("cerrada", true)
      .not("faltantes", "is", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();
    expect(JSON.stringify(j?.faltantes)).toContain(codigo(5));
    // Limpieza: se baja el faltante y se borra la jornada de prueba.
    const duenio = await clienteComo("duenio");
    await duenio.rpc("registrar_movimiento", { p_tubo: tubos[4]!, p_tipo: "descarga_camion", p_idempotency: randomUUID() });
    if (j) await admin.from("jornadas_camion").delete().eq("id", j.id);
  });
});
