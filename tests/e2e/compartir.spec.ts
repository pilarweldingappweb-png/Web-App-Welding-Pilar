import { expect, test, type Page } from "./base";
import { clienteAdmin } from "../rls/ayuda";
import { DUENIO, entrarYCrearClave, teclear } from "./ayuda";

/**
 * Prueba 6.16: compartir el PDF desde el Facturador Móvil hacia la app (share_target, Android).
 * Android manda un POST multipart a /compartir/factura; acá se arma ese mismo POST desde la página,
 * así pasa por el service worker igual que en el celu.
 */

const admin = clienteAdmin();
const sufijo = String(Date.now()).slice(-6);
const nombre = `Taller Compartido ${sufijo}`;
let clienteId = "";

const PDF = "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF";
const PNG_B64 = "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==";

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const { data, error } = await admin.from("clientes").insert({ nombre }).select("id").single();
  if (error) throw error;
  clienteId = data.id;
});

test.afterAll(async () => {
  const { data: fs } = await admin.from("facturas").select("archivo_path").eq("cliente_id", clienteId);
  const rutas = (fs ?? []).flatMap((f) => (f.archivo_path ? [f.archivo_path] : []));
  if (rutas.length) await admin.storage.from("facturas").remove(rutas);
  await admin.from("facturas").delete().eq("cliente_id", clienteId);
  await admin.from("clientes_alquiler_hist").delete().eq("cliente_id", clienteId);
  await admin.from("clientes").delete().eq("id", clienteId);
});

/** Espera a que el service worker controle la página (en el celu ya está instalado con la app). */
async function esperarServiceWorker(page: Page) {
  await page.waitForFunction(() => navigator.serviceWorker?.controller != null, undefined, { timeout: 20_000 });
}

/** Lo que hace Android al elegir "Welding Pilar" en el menú Compartir. */
async function compartir(page: Page, archivos: { nombre: string; tipo: string; texto?: string; base64?: string }[]) {
  await page.evaluate((lista) => {
    const form = document.createElement("form");
    form.method = "post";
    form.enctype = "multipart/form-data";
    form.action = "/compartir/factura";
    const input = document.createElement("input");
    input.type = "file";
    input.name = "archivos";
    input.multiple = true;
    const dt = new DataTransfer();
    for (const a of lista) {
      const datos = a.base64 ? Uint8Array.from(atob(a.base64), (c) => c.charCodeAt(0)) : new TextEncoder().encode(a.texto ?? "");
      dt.items.add(new File([datos], a.nombre, { type: a.tipo }));
    }
    input.files = dt.files;
    form.append(input);
    document.body.append(form);
    form.submit();
  }, archivos);
}

test("6.16 · sin sesión: compartir dos archivos, entrar y cargarlos de a uno", async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile, "Compartir hacia la app es del celu (Android)");
  test.skip(browserName === "webkit", "El iPhone no deja compartir archivos hacia una app web: solo Android");
  await page.goto("/login");
  await esperarServiceWorker(page);
  await compartir(page, [
    { nombre: "factura-0001-00000501.pdf", tipo: "application/pdf", texto: PDF },
    { nombre: "foto-factura.png", tipo: "image/png", base64: PNG_B64 },
  ]);

  // Sin sesión: pide entrar y vuelve a la factura con los archivos guardados en el celu.
  await expect(page).toHaveURL(/\/login\?volver=%2Ffacturas%2Fcompartida/);
  await page.getByLabel("Mail o usuario").fill(DUENIO.usuario);
  await page.getByLabel("Contraseña", { exact: true }).fill(DUENIO.contrasena());
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Creá tu clave." })).toBeVisible({ timeout: 20_000 });
  await teclear(page, "1958");
  await page.getByRole("button", { name: "Seguir" }).click();
  await teclear(page, "1958");
  await page.getByRole("button", { name: "Guardar clave" }).click();
  await expect(page).toHaveURL(/\/facturas\/compartida$/);

  // Primero el PDF, con el archivo ya adjunto.
  await expect(page.getByText("Archivo 1 de 2")).toBeVisible();
  await expect(page.getByText("factura-0001-00000501.pdf").first()).toBeVisible();
  await page.getByLabel("Buscar cliente por nombre o dirección").fill(`compartido ${sufijo}`);
  await page.getByRole("button", { name: new RegExp(nombre) }).click();
  await expect(page.getByText(`Cliente: ${nombre}`)).toBeVisible();
  await expect(page.getByRole("group", { name: "Archivo de la factura" })).toContainText("factura-0001-00000501.pdf");
  await page.getByLabel("Número de factura").fill("0001-00000501");
  await page.getByLabel("Importe").fill("45.000");
  await page.getByRole("button", { name: "Guardar factura" }).click();

  // Después la foto: se vuelve a elegir el cliente.
  await expect(page.getByText("foto-factura.png").first()).toBeVisible();
  await expect(page.getByText("Archivo 1 de 2")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "¿De qué cliente es?" })).toBeVisible();
  const { data: f } = await admin.from("facturas").select("archivo_path, importe").eq("cliente_id", clienteId).eq("numero", "0001-00000501").single();
  expect(f?.archivo_path).toMatch(/\.pdf$/);
  expect(Number(f?.importe)).toBe(45000);

  // La foto no era una factura: se descarta y no queda nada pendiente.
  await page.getByRole("button", { name: "No es una factura: descartar este archivo" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Descartar" }).click();
  await expect(page.getByText("No hay facturas para cargar")).toBeVisible();
});

test("6.16 · con sesión: compartir un PDF lo carga y vuelve a la cuenta del cliente", async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile, "Compartir hacia la app es del celu (Android)");
  test.skip(browserName === "webkit", "El iPhone no deja compartir archivos hacia una app web: solo Android");
  test.skip(browserName === "webkit", "El iPhone no deja compartir archivos hacia una app web: solo Android");
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  await esperarServiceWorker(page);
  await compartir(page, [{ nombre: "factura-0001-00000502.pdf", tipo: "application/pdf", texto: PDF }]);
  await expect(page).toHaveURL(/\/facturas\/compartida$/);
  await expect(page.getByText("Archivo 1 de")).toHaveCount(0);
  await page.getByLabel("Buscar cliente por nombre o dirección").fill(nombre);
  await page.getByRole("button", { name: new RegExp(nombre) }).click();
  await page.getByLabel("Número de factura").fill("0001-00000502");
  await page.getByLabel("Importe").fill("12.500");
  await page.getByRole("button", { name: "Guardar factura" }).click();
  await expect(page).toHaveURL(new RegExp(`/clientes/${clienteId}\\?ver=cuenta`));
  await expect(page.getByText("Factura N° 0001-00000502").first()).toBeVisible();
});

test("6.16 · el manifest ofrece compartir PDF e imágenes, y sin service worker pide compartir de nuevo", async ({ request }) => {
  const m = (await (await request.get("/manifest.webmanifest")).json()) as {
    share_target?: { action: string; method: string; enctype: string; params: { files: { name: string; accept: string[] }[] } };
  };
  expect(m.share_target).toMatchObject({ action: "/compartir/factura", method: "POST", enctype: "multipart/form-data" });
  expect(m.share_target?.params.files[0]).toMatchObject({ name: "archivos" });
  expect(m.share_target?.params.files[0]?.accept).toEqual(expect.arrayContaining(["application/pdf", "image/*"]));

  // Si el POST llega al servidor (service worker todavía no activo), no se pierde en silencio.
  const r = await request.post("/compartir/factura", { multipart: { archivos: { name: "f.pdf", mimeType: "application/pdf", buffer: Buffer.from(PDF) } }, maxRedirects: 0 });
  expect(r.status()).toBe(303);
  expect(r.headers()["location"]).toMatch(/\/facturas\/compartida\?sin_archivo=1$/);
});
