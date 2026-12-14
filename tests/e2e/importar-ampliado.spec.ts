import { writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type { Json } from "@/lib/supabase/tipos";
import { clienteAdmin } from "../rls/ayuda";
import { conDigito, facturaArca, pdfEscaneado, pdfLista, renglonVentas } from "../archivos-importar";
import { DUENIO, entrarYCrearClave } from "./ayuda";

/**
 * Cargar varios clientes ampliado (QA 14/12): facturas de ARCA en PDF (varias a la vez), PDF escaneado, PDF
 * con una lista, planilla con columnas raras (se eligen y se recuerdan), .txt de ventas, y "Completar los
 * datos que faltan" de un cliente que ya existe. Todo lo de prueba lleva MARCA y se borra al final; lo
 * elegido para las columnas vuelve a como estaba.
 */

const admin = clienteAdmin();
const s = String(Date.now()).slice(-6);
const MARCA = `QA14 IMP ${s}`;
const NO_SE_PUDO = "No pudimos leer este PDF. Probá con la planilla modelo o con las facturas del Facturador Móvil.";
let mapeoAntes: NonNullable<Json> = {};

test.skip(({ isMobile }) => !isMobile, "Se prueba en el celu");
test.describe.configure({ mode: "serial" });
test.setTimeout(150_000);

test.beforeAll(async () => {
  const { data } = await admin.from("negocio_config").select("mapeo_columnas").eq("id", 1).single();
  mapeoAntes = data?.mapeo_columnas ?? {};
});

test.afterAll(async () => {
  const { data } = await admin.from("clientes").select("id").ilike("nombre", `${MARCA}%`);
  const ids = (data ?? []).map((c) => c.id);
  if (ids.length) {
    await admin.from("clientes_alquiler_hist").delete().in("cliente_id", ids);
    await admin.from("clientes").delete().in("id", ids);
  }
  await admin.from("negocio_config").update({ mapeo_columnas: mapeoAntes }).eq("id", 1);
  const { count } = await admin.from("clientes").select("id", { count: "exact", head: true }).ilike("nombre", `${MARCA}%`);
  expect(count).toBe(0);
});

async function abrir(page: Page) {
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  await page.goto("/clientes/importar");
  await expect(page.getByText("Podés subir: la planilla modelo, una planilla tuya (Excel o CSV), facturas del Facturador Móvil (PDF) o el archivo de ventas del Facturador Móvil (.txt).")).toBeVisible();
}

const vista = (page: Page) => page.getByRole("list", { name: "Vista previa" });
const fila = (page: Page, texto: string) => vista(page).getByRole("listitem").filter({ hasText: texto });

test("tres facturas de ARCA a la vez: una nueva, una que ya existe (completa lo que falta) y una a consumidor final", async ({ page }, info) => {
  const cuitExistente = conDigito("3071112223");
  const cuitNuevo = conDigito("2033344455");
  await admin.from("clientes").insert({ nombre: `${MARCA} Existente S.A.`, direccion: "Dirección que ya tenía 10" });
  const archivos = [
    { nombre: "factura-0001.pdf", datos: await facturaArca({ tipoDoc: "CUIT", doc: cuitExistente, nombre: `${MARCA} EXISTENTE S.A.`, iva: "IVA Responsable Inscripto", domicilio: "Otra calle 99 - Pilar, Buenos Aires" }, 1) },
    { nombre: "factura-0002.pdf", datos: await facturaArca({ tipoDoc: "CUIT", doc: cuitNuevo, nombre: `${MARCA} GOMEZ JUAN`, iva: "Responsable Monotributo", domicilio: "Calle 9 N° 450 - Del Viso, Buenos Aires" }, 2, "B") },
    { nombre: "factura-0003.pdf", datos: await facturaArca({ tipoDoc: null, doc: "", nombre: "CONSUMIDOR FINAL", iva: "Consumidor Final", domicilio: "" }, 3, "B") },
  ].map((a) => {
    const ruta = info.outputPath(a.nombre);
    writeFileSync(ruta, a.datos);
    return ruta;
  });
  await abrir(page);
  await page.locator('input[type="file"]').setInputFiles(archivos);
  await expect(vista(page).getByRole("listitem")).toHaveCount(2, { timeout: 20_000 });
  await expect(page.getByRole("list", { name: "Archivos leídos" })).toContainText("factura-0003.pdf: Es una factura a consumidor final sin documento");
  await expect(fila(page, `${MARCA} GOMEZ JUAN`)).toContainText("Nuevo");
  await expect(fila(page, `${MARCA} GOMEZ JUAN`)).toContainText("Monotributo");
  const existente = fila(page, `${MARCA} EXISTENTE`);
  await expect(existente).toContainText("Ya existe");
  // La dirección ya la tenía: no se ofrece. Lo demás sí.
  await expect(existente).toContainText("Completar los datos que faltan: CUIT, localidad, condición frente al IVA");
  await page.screenshot({ path: `test-results/capturas/importar-facturas-${info.project.name}.png`, fullPage: true });
  await page.getByRole("button", { name: "Cargar 1 cliente y completar 1" }).click();
  await expect(page.getByText("Se cargó 1 cliente. A 1 cliente se le completaron los datos que faltaban.")).toBeVisible();

  const { data } = await admin.from("clientes").select("nombre, cuit, direccion, localidad, condicion_iva").ilike("nombre", `${MARCA}%`).order("nombre");
  expect(data).toEqual([
    { nombre: `${MARCA} Existente S.A.`, cuit: `${cuitExistente.slice(0, 2)}-${cuitExistente.slice(2, 10)}-${cuitExistente.slice(10)}`, direccion: "Dirección que ya tenía 10", localidad: "Pilar", condicion_iva: "Responsable Inscripto" },
    { nombre: `${MARCA} GOMEZ JUAN`, cuit: `${cuitNuevo.slice(0, 2)}-${cuitNuevo.slice(2, 10)}-${cuitNuevo.slice(10)}`, direccion: "Calle 9 N° 450", localidad: "Del Viso", condicion_iva: "Monotributo" },
  ]);
});

test("un PDF escaneado (sin texto) avisa enseguida y no se queda cargando", async ({ page }, info) => {
  const ruta = info.outputPath("escaneado.pdf");
  writeFileSync(ruta, await pdfEscaneado());
  await abrir(page);
  await page.locator('input[type="file"]').setInputFiles(ruta);
  await expect(page.getByRole("alert").filter({ hasText: NO_SE_PUDO })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Subir archivos")).toBeVisible();
});

test("un PDF con una lista de clientes se lee como planilla", async ({ page }, info) => {
  const c1 = conDigito("3070000011");
  const ruta = info.outputPath("lista.pdf");
  writeFileSync(
    ruta,
    await pdfLista([
      [`${MARCA} Taller Norte`, `${c1.slice(0, 2)}-${c1.slice(2, 10)}-${c1.slice(10)}`, "11 5303-8409", "Ruta 26 km 3"],
      [`${MARCA} Gomería Sur`, "", "0230 442-1234", "Belgrano 50"],
    ]),
  );
  await abrir(page);
  await page.locator('input[type="file"]').setInputFiles(ruta);
  await expect(vista(page).getByRole("listitem")).toHaveCount(2, { timeout: 20_000 });
  await expect(fila(page, `${MARCA} Taller Norte`)).toContainText(`CUIT ${c1.slice(0, 2)}-${c1.slice(2, 10)}-${c1.slice(10)}`);
  await page.getByRole("button", { name: "Cargar 2 clientes" }).click();
  await expect(page.getByText("Se cargaron 2 clientes.")).toBeVisible();
  const { data } = await admin.from("clientes").select("nombre, direccion, telefono_e164").in("nombre", [`${MARCA} Taller Norte`, `${MARCA} Gomería Sur`]).order("nombre");
  expect(data).toEqual([
    { nombre: `${MARCA} Gomería Sur`, direccion: "Belgrano 50", telefono_e164: "+542304421234".replace("+54", "+549") },
    { nombre: `${MARCA} Taller Norte`, direccion: "Ruta 26 km 3", telefono_e164: "+5491153038409" },
  ]);
});

test("planilla con columnas raras: se elige qué es cada una y la próxima vez ya viene elegido", async ({ page }, info) => {
  const csv = (n: string) =>
    ["Razón Social;Cel.;Mail;Localidad;Saldo;Vendedor;Ubicación Maps;Precio alquiler", `${MARCA} ${n};11 5303-8409;Taller@Ejemplo.com;Pilar;$ 1.200;Juan;https://www.google.com/maps/@-34.4587,-58.9142,17z;12.000`].join("\r\n");
  const r1 = info.outputPath("rara1.csv");
  writeFileSync(r1, csv("Rara Uno"));
  await abrir(page);
  await page.locator('input[type="file"]').setInputFiles(r1);
  const seccion = page.getByRole("region", { name: "Columnas que no reconocimos" });
  await expect(seccion).toBeVisible();
  await seccion.getByLabel("«Vendedor»: esta columna es").selectOption("contacto");
  await seccion.getByLabel("«Saldo»: esta columna es").selectOption("ignorar");
  await seccion.getByLabel("«Ubicación Maps»: esta columna es").selectOption("maps");
  await expect(fila(page, `${MARCA} Rara Uno`)).toContainText("Con ubicación");
  await expect(fila(page, `${MARCA} Rara Uno`)).toContainText("Paga alquiler ($12000)");
  await page.screenshot({ path: `test-results/capturas/importar-columnas-${info.project.name}.png`, fullPage: true });
  await page.getByRole("button", { name: "Cargar 1 cliente" }).click();
  await expect(page.getByText("Se cargó 1 cliente.")).toBeVisible();
  const { data } = await admin.from("clientes").select("nombre, email, localidad, contacto, notas, lat, lng, paga_alquiler, alquiler_mes_propio").eq("nombre", `${MARCA} Rara Uno`).single();
  expect(data).toEqual({ nombre: `${MARCA} Rara Uno`, email: "taller@ejemplo.com", localidad: "Pilar", contacto: "Juan", notas: null, lat: -34.4587, lng: -58.9142, paga_alquiler: true, alquiler_mes_propio: 12000 });

  // La próxima planilla con esos encabezados ya viene con lo elegido.
  const r2 = info.outputPath("rara2.csv");
  writeFileSync(r2, csv("Rara Dos"));
  await page.goto("/clientes/importar");
  await page.locator('input[type="file"]').setInputFiles(r2);
  await expect(seccion.getByLabel("«Vendedor»: esta columna es")).toHaveValue("contacto");
  await expect(seccion.getByLabel("«Saldo»: esta columna es")).toHaveValue("ignorar");
});

test("el .txt de ventas del Facturador Móvil: un cliente por documento, sin consumidor final", async ({ page }, info) => {
  const cuit = conDigito("3071999888");
  const ruta = info.outputPath("VENTAS_CBTE.txt");
  writeFileSync(
    ruta,
    [
      renglonVentas("20261201", "80", cuit, `${MARCA} METAL`, 1),
      renglonVentas("20261202", "80", cuit, `${MARCA} METAL`, 2),
      renglonVentas("20261203", "96", "28123456", `${MARCA} PEREZ`, 3),
      renglonVentas("20261204", "99", "0", "CONSUMIDOR FINAL", 4),
    ].join("\r\n"),
  );
  await abrir(page);
  await page.locator('input[type="file"]').setInputFiles(ruta);
  await expect(vista(page).getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: "Cargar 2 clientes" }).click();
  await expect(page.getByText("Se cargaron 2 clientes.")).toBeVisible();
  const { data } = await admin.from("clientes").select("nombre, cuit, notas").in("nombre", [`${MARCA} METAL`, `${MARCA} PEREZ`]).order("nombre");
  expect(data).toEqual([
    { nombre: `${MARCA} METAL`, cuit: `${cuit.slice(0, 2)}-${cuit.slice(2, 10)}-${cuit.slice(10)}`, notas: null },
    { nombre: `${MARCA} PEREZ`, cuit: null, notas: "DNI 28123456" },
  ]);
});
