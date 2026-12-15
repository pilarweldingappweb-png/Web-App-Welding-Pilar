import { expect, test } from "./base";
import { formatearDinero } from "@/lib/dinero";
import { hoyAr } from "@/lib/fechas";
import { sumarDias } from "@/lib/hoja-de-vida";
import { IDS, clienteAdmin } from "../rls/ayuda";
import { DUENIO, EMPLEADO, entrarYCrearClave } from "./ayuda";

/** Pruebas 8.1–8.3, 8.7, 8.9–8.16, 6.13, 6.15 y 7.1: avisos, inicio, recorrido y mapa. */

const admin = clienteAdmin();
const sufijo = String(Date.now()).slice(-6);
const HOY = hoyAr();
const nombre = `Gomería Aviso ${sufijo}`;
const sinUbicacion = `Bicicletería Sin Mapa ${sufijo}`;
const clientes: string[] = [];
const tubos: string[] = [];
const codigo = `P96${sufijo}1WP`;

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const { data: cs, error } = await admin
    .from("clientes")
    .insert([
      { nombre, telefono_e164: "+5491153038409", lat: -34.45, lng: -58.91, direccion: "Ruta 8 km 50" },
      { nombre: sinUbicacion, direccion: "Sin número" },
    ])
    .select("id, nombre");
  if (error) throw error;
  clientes.push(...cs.map((c) => c.id));
  const [conMapa, sinMapa] = [cs.find((c) => c.nombre === nombre)!.id, cs.find((c) => c.nombre === sinUbicacion)!.id];
  // Tubo parado hace 70 días en la gomería (8.3) y otro sin ubicación en la bicicletería.
  for (const [k, cliente] of [
    [1, conMapa],
    [2, sinMapa],
  ] as const) {
    const { data: t, error: e } = await admin
      .from("tubos")
      .insert({ codigo: k === 1 ? codigo : `P96${sufijo}2WP`, gas_id: IDS.gasOxigeno, estado: "cliente", cliente_id: cliente, ph_ultima: `${Number(HOY.slice(0, 4)) - 3}-01-01` })
      .select("id")
      .single();
    if (e) throw e;
    tubos.push(t.id);
    const desde = sumarDias(HOY, -70);
    const { data: m } = await admin.from("movimientos").insert({ tubo_id: t.id, tipo: "entrega", cliente_id: cliente, ocurrido_en: `${desde}T12:00:00-03:00` }).select("id").single();
    await admin.from("estadias").insert({ tubo_id: t.id, cliente_id: cliente, desde, mov_entrega_id: m?.id });
  }
  // Deuda vencida (6.13).
  await admin.from("facturas").insert({ cliente_id: conMapa, numero: `AV-${sufijo}`, fecha: sumarDias(HOY, -30), vencimiento: sumarDias(HOY, -1), importe: 18000 });
});

test.afterAll(async () => {
  await admin.from("paradas").delete().in("cliente_id", clientes);
  await admin.from("pedidos").delete().in("cliente_id", clientes);
  await admin.from("estadias").delete().in("tubo_id", tubos);
  await admin.from("movimientos").delete().in("tubo_id", tubos);
  await admin.from("tubos").delete().in("id", tubos);
  await admin.from("facturas").delete().in("cliente_id", clientes);
  await admin.from("clientes_alquiler_hist").delete().in("cliente_id", clientes);
  await admin.from("clientes").delete().in("id", clientes);
});

test.describe("avisos, inicio, recorrido y mapa", () => {
  test.setTimeout(150_000);

  test("8.3, 8.7, 6.13, 8.10 · avisos con contador; sumar al recorrido desde un aviso", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Se prueba en el celu");
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    // QA 13/12: el globito cuenta solo lo nuevo desde la última vez que entraste a Avisos.
    await page.evaluate(() => localStorage.removeItem("avisos-vistos"));
    await page.reload();
    await expect(page.getByRole("link", { name: /^Avisos: (\d+|99\+) nuevos?$/ })).toBeVisible();
    await page.goto("/avisos");
    const parados = page.getByRole("region", { name: /Parados hace más de 60 días/ });
    const fila = parados.getByRole("listitem").filter({ hasText: codigo });
    await expect(fila).toContainText(`en ${nombre}`);
    await expect(fila).toContainText("Hace 70 días");
    await expect(page.getByRole("region", { name: /Deudas vencidas/ })).toContainText(`AV-${sufijo}`);

    // Entrando a Avisos, lo que ves queda visto: al volver, el menú ya no tiene número.
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Avisos", exact: true })).toBeVisible();
    // Queda en la base, no en el navegador: en otro navegador (sin nada guardado) tampoco hay número.
    const otro = await page.context().browser()!.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const otraPagina = await otro.newPage();
    await entrarYCrearClave(otraPagina, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await expect(otraPagina.getByRole("link", { name: "Avisos", exact: true })).toBeVisible();
    await otro.close();
    await page.goto("/avisos");

    await fila.getByRole("button", { name: "Sumar al recorrido" }).click();
    await expect(fila.getByText("En el recorrido de hoy")).toBeVisible();
    // QA: después de recargar sigue diciendo "En el recorrido de hoy" y no suma al número.
    await page.reload();
    await expect(fila.getByText("En el recorrido de hoy")).toBeVisible();
    await expect(fila.getByRole("button", { name: "Sumar al recorrido" })).toHaveCount(0);
    await expect(page.getByText(/tubos? parados? ya est(á|án) en el recorrido de hoy/)).toBeVisible();

    // QA: "Posponer 7 días" saca el aviso del tubo parado.
    await fila.getByRole("button", { name: /^Más opciones/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Posponer 7 días" }).click();
    await expect(parados.getByRole("listitem").filter({ hasText: codigo })).toHaveCount(0);
  });

  test("8.9, 8.11, 8.12, 6.15 · inicio del dueño, pedido por teléfono, ordenar y Google Maps", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Se prueba en el celu");
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await expect(page.getByRole("link", { name: /Escanear un tubo/ }).first()).toBeVisible();
    // 6.15: "Te deben" del inicio = suma de saldos.
    const { data: saldos } = await admin.from("v_cliente_saldo").select("saldo").gt("saldo", 0);
    const total = (saldos ?? []).reduce((a, s) => a + Number(s.saldo), 0);
    // Taller claro: fila "Te deben" con el monto a la derecha.
    const filaDeben = page.getByRole("main").getByRole("link").filter({ hasText: "Te deben" }).filter({ visible: true }).first();
    await expect(filaDeben).toContainText(formatearDinero(total));

    await page.goto("/recorrido");
    await page.getByRole("button", { name: "Agregar parada" }).click();
    await page.getByLabel("¿Qué cliente?").fill(`sin mapa ${sufijo}`);
    await page.getByRole("button", { name: new RegExp(sinUbicacion) }).click();
    await page.getByRole("button", { name: "Retirar vacíos" }).click();
    // QA: la cantidad solo acepta números y no deja retirar más tubos de los que tiene (tiene 1).
    const cantidad = page.getByLabel("¿Cuántos tubos?");
    await cantidad.fill("abc2");
    await expect(cantidad).toHaveValue("2");
    await page.getByRole("button", { name: "Sumar al recorrido" }).click();
    await expect(page.getByText("Tiene 1 tubo: no podés retirar 2.")).toBeVisible();
    await expect(cantidad).toHaveAttribute("aria-invalid", "true");
    await cantidad.fill("1");
    await page.getByRole("button", { name: "Sumar al recorrido" }).click();
    const paradas = page.getByRole("list", { name: "Paradas que faltan" });
    await expect(paradas.getByRole("listitem").filter({ hasText: sinUbicacion })).toContainText("Retirar 1");

    // 8.11: subir la última y que quede guardado.
    const ultima = paradas.getByRole("listitem").last();
    await expect(ultima).toContainText(sinUbicacion);
    const antes = await paradas.getByRole("listitem").count();
    await page.getByRole("button", { name: `Subir ${sinUbicacion}` }).click();
    await expect(paradas.getByRole("listitem").nth(antes - 2)).toContainText(sinUbicacion);
    await page.waitForTimeout(800);
    await page.reload();
    await expect(page.getByRole("list", { name: "Paradas que faltan" }).getByRole("listitem").nth(antes - 2)).toContainText(sinUbicacion);

    // 8.12: Google Maps con las paradas.
    const href = await page.getByRole("link", { name: "Arrancar con Google Maps" }).getAttribute("href");
    expect(href).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1/);

    // 8.9: aparece en "Para hoy" del inicio (retiros pedidos).
    await page.goto("/");
    await expect(page.getByRole("main").getByText(`Retirar 1 tubo en ${sinUbicacion}`).first()).toBeVisible();
    // Y en la ficha del cliente, tarjeta del pedido.
    await page.goto(`/clientes/${clientes[1]}`);
    await expect(page.getByText(/Pidió retirar 1 tubo hoy/)).toBeVisible();
    await expect(page.getByText("Ya está en el recorrido de hoy.")).toBeVisible();

    // QA: una parada se puede marcar hecha, volver a pendiente y quitar (con su pedido).
    await page.goto("/recorrido");
    await page.getByRole("button", { name: new RegExp(`^Opciones de ${sinUbicacion}`) }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Marcar como hecha" }).click();
    // UX 2.1: las hechas quedan plegadas al final.
    await page.getByText(/^Hechas \(\d+\)/).click();
    await expect(page.getByRole("list", { name: "Paradas hechas" }).getByRole("listitem").filter({ hasText: sinUbicacion })).toContainText("Hecha");
    await page.getByRole("button", { name: new RegExp(`^Opciones de ${sinUbicacion}`) }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Quitar del recorrido" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Quitar" }).click();
    await expect(page.getByRole("button", { name: new RegExp(`^Opciones de ${sinUbicacion}`) })).toHaveCount(0);
  });

  test("8.14–8.16 · mapa con puntos, tarjeta del cliente y sin ubicación", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Se prueba en el celu");
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/mapa");
    const lista = page.getByRole("list", { name: "Clientes con tubos" });
    await expect(lista.getByRole("link", { name: new RegExp(sinUbicacion) })).toContainText("Sin ubicación");
    await lista.getByRole("button", { name: new RegExp(nombre) }).click();
    // Al elegirlo, el mapa se centra en su punto.
    const mapa = page.locator(".leaflet-container");
    const punto = page.locator(`.leaflet-marker-icon[title="${nombre}"]`);
    await expect(async () => {
      const [m, p] = await Promise.all([mapa.boundingBox(), punto.boundingBox()]);
      expect(Math.abs(m!.x + m!.width / 2 - (p!.x + p!.width / 2))).toBeLessThan(8);
      expect(Math.abs(m!.y + m!.height / 2 - (p!.y + p!.height / 2))).toBeLessThan(8);
    }).toPass({ timeout: 8000 });
    // La tarjeta va fuera del mapa (debajo en el celu), no como diálogo encima.
    const tarjeta = page.getByRole("region", { name: `Cliente elegido: ${nombre}` });
    await expect(tarjeta).toContainText("Tiene 1 tubo");
    await expect(tarjeta.getByRole("link", { name: "Ver ficha" })).toHaveAttribute("href", `/clientes/${clientes[0]}`);
  });

  test("7.1 y 8.13 · inicio del empleado con sus entregas; entregar marca la parada hecha", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Se prueba en el celu");
    await entrarYCrearClave(page, EMPLEADO.usuario, EMPLEADO.contrasena(), "2468");
    const entregas = page.getByRole("region", { name: "Tus entregas de hoy" });
    await expect(entregas).toContainText(nombre);
    await expect(page.getByRole("link", { name: "Cargar un pago" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Mapa", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Camión", exact: true })).toBeVisible();
    await expect(page.getByText(/Te deben/)).toHaveCount(0);

    // Retiro en la gomería (el pedido es de la bicicletería: la gomería solo tenía la parada).
    const { data: tubo } = await admin.from("tubos").select("id").eq("codigo", codigo).single();
    await admin.from("movimientos").insert({ tubo_id: tubo!.id, tipo: "retiro", cliente_id: clientes[0] });
    await page.reload();
    await expect(entregas.getByRole("listitem").filter({ hasText: nombre })).toContainText("Hecha");
  });
});
