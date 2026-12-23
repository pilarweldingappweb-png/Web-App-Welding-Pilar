import { expect, test, type Page } from "./base";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/tipos";
import { DUENIO, EMPLEADO, entrarYCrearClave, escribirNumero, variable } from "./ayuda";

/**
 * Pruebas de las secciones 2 y 3 del plan: el empleado entrega 2 tubos con firma, se genera
 * el remito con link público, WhatsApp con teléfono nuevo, retira uno, y una visita mixta sin GPS.
 * Sin cámara en el navegador de prueba: se usa la entrada manual del número grabado (prueba 2.4).
 */

const admin = () =>
  createClient<Database>(variable("NEXT_PUBLIC_SUPABASE_URL"), variable("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

const OXIGENO = "00000000-0000-4000-a000-000000000005";
// Lejos de los clientes del seed: el sugerido es el de la prueba.
const LUGAR = { latitude: -34.3001, longitude: -59.1001 };
const sufijo = String(Date.now()).slice(-6);
const NUMEROS = [`97${sufijo}1`, `97${sufijo}2`, `97${sufijo}3`];
const CODIGOS = NUMEROS.map((n) => `P${n}WP`);
let clienteId = "";
let clienteNombre = "";
const tubos: string[] = [];

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const db = admin();
  clienteNombre = `Gomería Prueba ${sufijo}`;
  const { data: c, error } = await db
    .from("clientes")
    .insert({ nombre: clienteNombre, direccion: "Ruta 8 km 50", lat: -34.3, lng: -59.1 })
    .select("id")
    .single();
  if (error) throw error;
  clienteId = c.id;
  for (const [i, codigo] of CODIGOS.entries()) {
    const { data: t, error: e } = await db
      .from("tubos")
      .insert({ codigo, numero_grabado: NUMEROS[i], gas_id: OXIGENO, capacidad: "6 m³", estado: "galpon_lleno", ph_ultima: "2024-03-01" })
      .select("id")
      .single();
    if (e) throw e;
    tubos.push(t.id);
  }
});

test.afterAll(async () => {
  const db = admin();
  const { data: visitas } = await db.from("visitas").select("id, firma_path").eq("cliente_id", clienteId);
  const ids = (visitas ?? []).map((v) => v.id);
  const { data: remitos } = await db.from("remitos").select("id, pdf_path").in("visita_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  const firmas = (visitas ?? []).flatMap((v) => (v.firma_path ? [v.firma_path] : []));
  const pdfs = (remitos ?? []).flatMap((r) => (r.pdf_path ? [r.pdf_path] : []));
  if (firmas.length) await db.storage.from("firmas").remove(firmas);
  if (pdfs.length) await db.storage.from("remitos").remove(pdfs);
  const rids = (remitos ?? []).map((r) => r.id);
  if (rids.length) {
    await db.from("remito_items").delete().in("remito_id", rids);
    await db.from("remitos").delete().in("id", rids);
  }
  await db.from("estadias").delete().in("tubo_id", tubos);
  await db.from("movimientos").delete().in("tubo_id", tubos);
  await db.from("tubos").delete().in("id", tubos);
  if (ids.length) await db.from("visitas").delete().in("id", ids);
  await db.from("clientes_alquiler_hist").delete().eq("cliente_id", clienteId);
  await db.from("clientes").delete().eq("id", clienteId);
});

async function firmar(page: Page, nombre: string) {
  await page.getByRole("link", { name: "Terminar y firmar" }).click();
  await expect(page.getByRole("list", { name: "Pasos para cerrar la entrega" })).toBeVisible();
  const lienzo = page.locator("canvas").first();
  const caja = await lienzo.boundingBox();
  if (!caja) throw new Error("Sin lienzo de firma");
  await page.mouse.move(caja.x + 30, caja.y + 40);
  await page.mouse.down();
  await page.mouse.move(caja.x + 120, caja.y + 90, { steps: 8 });
  await page.mouse.move(caja.x + 220, caja.y + 50, { steps: 8 });
  await page.mouse.up();
  await page.getByLabel("Nombre de quien recibe").fill(nombre);
  await page.getByRole("button", { name: "Guardar remito" }).click();
  await expect(page.getByRole("heading", { name: "Listo." })).toBeVisible({ timeout: 20_000 });
}

test.describe("entrega y retiro", () => {
  test.skip(({ isMobile }) => !isMobile, "El flujo de calle se prueba en el celu");
  test.setTimeout(150_000);

  test("2.5, 2.11, 3.1, 3.2, 3.5, 3.10, 3.14, 3.15 y UX 1.1 · entrega de 3 tubos sin salir de la cámara, con firma, remito y WhatsApp", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ ...LUGAR, accuracy: 12 });
    await entrarYCrearClave(page, EMPLEADO.usuario, EMPLEADO.contrasena(), "2468");

    await page.goto("/escanear");
    await escribirNumero(page, NUMEROS[0]!);
    // Tarjeta sin salir de la cámara: código, dónde está y la acción sugerida.
    await expect(page.getByText(CODIGOS[0]!)).toBeVisible();
    await expect(page.getByText("Lleno, en tu galpón")).toBeVisible();
    await expect(page.getByRole("link", { name: "Otras opciones" })).toBeVisible();
    await page.getByRole("button", { name: /Lo dejo en un cliente/ }).click();

    await expect(page.getByRole("heading", { name: "¿Dónde lo dejás?" })).toBeVisible();
    await expect(page.getByText(clienteNombre).first()).toBeVisible();
    await expect(page.getByText(/precisión 12 m/)).toBeVisible();
    await page.getByRole("button", { name: "Sí, es acá" }).click();

    // Modo visita: la cámara sigue abierta con el contador arriba.
    await expect(page).toHaveURL(/\/escanear\?visita=/);
    const contador = page.locator("[data-contador-visita]");
    await expect(contador).toContainText(clienteNombre);
    await expect(contador).toContainText("1 tubo");

    await escribirNumero(page, NUMEROS[1]!);
    await expect(page.getByText(`Listo: ya quedó en ${clienteNombre}`)).toBeVisible();
    await expect(contador).toContainText("2 tubos");
    // El mismo tubo otra vez: no se duplica.
    await escribirNumero(page, NUMEROS[1]!);
    await expect(page.getByText("Ya está en esta entrega")).toBeVisible();
    await escribirNumero(page, NUMEROS[2]!);
    await expect(contador).toContainText("3 tubos");
    await contador.click();
    await expect(page.getByRole("dialog").getByText("Entregás 3")).toBeVisible();
    // Quitar uno y volver a sumarlo: queda igual que antes.
    await page.getByRole("dialog").getByRole("button", { name: `Quitar ${CODIGOS[2]}` }).click();
    await expect(page.getByText(`Listo: el ${CODIGOS[2]} ya no está en esta entrega`)).toBeVisible();
    await expect(contador).toContainText("2 tubos");
    expect((await admin().from("tubos").select("estado").eq("id", tubos[2]!).single()).data?.estado).toBe("galpon_lleno");
    await page.keyboard.press("Escape");
    await escribirNumero(page, NUMEROS[2]!);
    await expect(contador).toContainText("3 tubos");

    await firmar(page, "Juan Pérez");
    await expect(page.getByText(`Los 3 tubos quedaron en ${clienteNombre}.`)).toBeVisible();
    await expect(page.getByText("Juan Pérez")).toBeVisible();
    await expect(page.getByAltText(/Firma de Juan Pérez/)).toBeVisible();

    // 3.4 · sin teléfono: se carga y queda guardado.
    await page.getByRole("button", { name: "Mandar remito por WhatsApp" }).click();
    await page.getByRole("textbox", { name: "Teléfono" }).fill("11 5303-8409");
    const popup = context.waitForEvent("page");
    await page.getByRole("button", { name: "Guardar y abrir WhatsApp" }).click();
    const wa = await popup;
    expect(wa.url()).toContain("5491153038409");
    await wa.close();
    const link = page.getByRole("link", { name: "Mandar remito por WhatsApp" });
    await expect(link).toHaveAttribute("href", /^https:\/\/wa\.me\/5491153038409\?text=.*%2Fr%2F[A-Za-z0-9_-]{32}/);

    const db = admin();
    const { data: tubosDb } = await db.from("tubos").select("estado, cliente_id").in("id", tubos);
    expect(tubosDb?.every((t) => t.estado === "cliente" && t.cliente_id === clienteId)).toBe(true);
    const { data: cli } = await db.from("clientes").select("telefono_e164").eq("id", clienteId).single();
    expect(cli?.telefono_e164).toBe("+5491153038409");
  });

  test("3.12 y 3.13 · link público del remito y token alterado", async ({ request }) => {
    const db = admin();
    const { data: visitas } = await db.from("visitas").select("id").eq("cliente_id", clienteId);
    const { data: remito } = await db
      .from("remitos")
      .select("token")
      .in("visita_id", (visitas ?? []).map((v) => v.id))
      .limit(1)
      .single();
    expect(remito?.token).toMatch(/^[A-Za-z0-9_-]{32}$/);
    const ok = await request.get(`/r/${remito!.token}`);
    expect(ok.status()).toBe(200);
    expect(ok.headers()["content-type"]).toContain("application/pdf");
    expect((await ok.body()).subarray(0, 5).toString()).toBe("%PDF-");
    const alterado = `${remito!.token.slice(0, -1)}${remito!.token.endsWith("A") ? "B" : "A"}`;
    expect((await request.get(`/r/${alterado}`)).status()).toBe(404);
  });

  test("2.12 · retiro: el cliente figura sugerido y vuelve vacío al galpón", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ ...LUGAR, accuracy: 20 });
    await entrarYCrearClave(page, EMPLEADO.usuario, EMPLEADO.contrasena(), "2468");
    await page.goto("/escanear");
    await escribirNumero(page, NUMEROS[0]!);
    await expect(page.getByText(`Lo tiene ${clienteNombre}`)).toBeVisible();
    await page.getByRole("button", { name: /Lo retiro vacío/ }).click();
    await page.getByRole("button", { name: "Sí, lo retiro" }).click();
    await expect(page.getByRole("heading", { name: "¿De dónde lo retirás?" })).toBeVisible();
    await page.getByRole("button", { name: "Sí, es acá" }).click();
    await expect(page.locator("[data-contador-visita]")).toContainText("1 tubo");
    await firmar(page, "Juan Pérez");
    await expect(page.getByText(`Retiraste el ${CODIGOS[0]} de ${clienteNombre}.`)).toBeVisible();
    const { data } = await admin().from("tubos").select("estado, cliente_id").eq("id", tubos[0]!).single();
    expect(data).toEqual({ estado: "galpon_vacio", cliente_id: null });
  });

  test("2.6, 2.8, 2.9 y 2.10 · el dueño da de alta un tubo nuevo desde el escaneo", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/escanear");
    const numero = `98${sufijo}`;
    await escribirNumero(page, numero);
    await expect(page.getByText("Este tubo no está cargado")).toBeVisible();
    await page.getByRole("button", { name: "Darlo de alta" }).click();
    // La misma pantalla de "Agregar tubos", con el código ya en la lista.
    await expect(page.getByRole("heading", { name: "Agregar tubos" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Tubos agregados" })).toContainText(`${numero}WP`);
    await page.getByRole("button", { name: "Oxígeno" }).click();
    await page.getByLabel("Fecha de la última prueba hidráulica").fill("2023-05-10");
    await expect(page.getByText(/vence en mayo de 2028/)).toBeVisible();
    await page.getByRole("button", { name: "Guardar 1 tubo" }).click();
    await expect(page.getByText("Listo: 1 tubo dado de alta.")).toBeVisible();
    const { data } = await admin().from("tubos").select("id, estado").eq("numero_grabado", numero).single();
    expect(data?.estado).toBe("galpon_lleno");
    if (data) tubos.push(data.id);

    // 2.9 · el mismo número otra vez: avisa que ya está, no duplica.
    await page.goto("/escanear");
    await escribirNumero(page, numero);
    await expect(page.getByText(/Lleno, en tu galpón/)).toBeVisible();
  });

  test("2.7, 3.3, 3.4, 3.6, 3.7 y 3.9 · sin GPS: busca el cliente, entrega y retira en la misma visita", async ({ page }) => {
    // Sin permiso de ubicación ni cámara.
    await entrarYCrearClave(page, EMPLEADO.usuario, EMPLEADO.contrasena(), "2468");
    const numero = `98${sufijo}`;
    await page.goto("/escanear");
    await expect(page.getByRole("heading", { name: /La cámara no tiene permiso|No encontramos la cámara/ })).toBeVisible();
    await escribirNumero(page, numero);
    await page.getByRole("button", { name: /Lo dejo en un cliente/ }).click();
    await expect(page.getByText(/No pudimos tomar la ubicación/)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Sí, es acá" })).toHaveCount(0);
    await page.getByLabel("Buscar cliente por nombre o dirección").fill(clienteNombre);
    await page.getByRole("button", { name: new RegExp(clienteNombre) }).click();
    await expect(page.locator("[data-contador-visita]")).toContainText("1 tubo");

    // Está en este cliente: no se retira solo, pregunta.
    await escribirNumero(page, NUMEROS[1]!);
    await expect(page.getByText(`Lo tiene ${clienteNombre}`)).toBeVisible();
    await page.getByRole("button", { name: "Lo retiro vacío" }).click();
    await expect(page.getByText("Sumado: lo retirás")).toBeVisible();
    await page.locator("[data-contador-visita]").click();
    await expect(page.getByRole("dialog").getByText("Entregás 1 · Retirás 1")).toBeVisible();
    await page.keyboard.press("Escape");

    // 3.6 · Borrar limpia la firma.
    await page.getByRole("link", { name: "Terminar y firmar" }).click();
    const lienzo = page.locator("canvas").first();
    const caja = (await lienzo.boundingBox())!;
    await page.mouse.move(caja.x + 30, caja.y + 40);
    await page.mouse.down();
    await page.mouse.move(caja.x + 200, caja.y + 80, { steps: 8 });
    await page.mouse.up();
    await page.getByRole("button", { name: "Borrar y firmar de nuevo" }).click();
    // UX 1.2 · sin firma, "Guardar remito" queda desactivado y marca lo que falta.
    const guardar = page.getByRole("button", { name: "Guardar remito" });
    await expect(guardar).toHaveAttribute("aria-disabled", "true");
    await guardar.dispatchEvent("click");
    await expect(page.getByText("Falta la firma de quien recibe.")).toBeVisible();
    // El aviso corrió el lienzo para abajo: se vuelve a medir.
    const caja2 = (await lienzo.boundingBox())!;
    await page.mouse.move(caja2.x + 30, caja2.y + 40);
    await page.mouse.down();
    await page.mouse.move(caja2.x + 200, caja2.y + 80, { steps: 8 });
    await page.mouse.up();
    // El nombre es opcional: con la firma alcanza.
    await expect(guardar).not.toHaveAttribute("aria-disabled", "true");
    await page.goto(page.url().replace(/\/firma$/, ""));
    await firmar(page, "Ana Gómez");
    await expect(page.getByText(`Dejaste 1 y retiraste 1 en ${clienteNombre}.`)).toBeVisible();
    await expect(page.getByText("Sin ubicación")).toBeVisible();

    // 3.9 · los 3 remitos de la prueba tienen números consecutivos.
    const db = admin();
    const { data: visitas } = await db.from("visitas").select("id").eq("cliente_id", clienteId);
    const { data: remitos } = await db
      .from("remitos")
      .select("numero")
      .in("visita_id", (visitas ?? []).map((v) => v.id))
      .order("numero");
    const numeros = (remitos ?? []).map((r) => Number(r.numero));
    expect(numeros).toHaveLength(3);
    expect(numeros[1]! - numeros[0]!).toBe(1);
    expect(numeros[2]! - numeros[1]!).toBe(1);
  });

  test("2.15 · con la prueba hidráulica vencida no ofrece entregar", async ({ page }) => {
    // Tubo propio: el de la semilla lo pueden haber mandado a prueba en las revisiones.
    const { data: vencido, error } = await admin()
      .from("tubos")
      .insert({ codigo: `PV${Date.now()}`, gas_id: "00000000-0000-4000-a000-000000000005", estado: "galpon_lleno", ph_ultima: "2015-01-01" })
      .select("id")
      .single();
    if (error) throw error;
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto(`/tubos/${vencido.id}/accion`);
    await expect(page.getByText(/Prueba hidráulica vencida desde el/)).toBeVisible();
    await expect(page.getByText("No se puede entregar: mandalo a prueba hidráulica.")).toBeVisible();
    await expect(page.getByRole("button", { name: /Lo dejo/ })).toHaveCount(0);
    await admin().from("tubos").delete().eq("id", vencido.id);
  });
});
