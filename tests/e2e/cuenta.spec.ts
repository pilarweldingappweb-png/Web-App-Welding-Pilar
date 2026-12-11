import { expect, test, type Page } from "@playwright/test";
import { clienteAdmin } from "../rls/ayuda";
import { DUENIO, EMPLEADO, entrarYCrearClave } from "./ayuda";

/** Pruebas 6.1–6.12 y 6.14 del plan: facturas, pagos, cuenta corriente, deudores y pagos a confirmar. */

const admin = clienteAdmin();
const sufijo = String(Date.now()).slice(-6);
const nombre = `Taller Cuenta ${sufijo}`;
let clienteId = "";

// PNG de 2×2 y PDF mínimo para simular la foto y el archivo del Facturador.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==",
  "base64",
);
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF");

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const { data, error } = await admin.from("clientes").insert({ nombre, telefono_e164: "+5491153038409" }).select("id").single();
  if (error) throw error;
  clienteId = data.id;
});

test.afterAll(async () => {
  const { data: fs } = await admin.from("facturas").select("archivo_path").eq("cliente_id", clienteId);
  const { data: ps } = await admin.from("pagos").select("comprobante_path").eq("cliente_id", clienteId);
  const fArch = (fs ?? []).flatMap((f) => (f.archivo_path ? [f.archivo_path] : []));
  const pArch = (ps ?? []).flatMap((p) => (p.comprobante_path ? [p.comprobante_path] : []));
  if (fArch.length) await admin.storage.from("facturas").remove(fArch);
  if (pArch.length) await admin.storage.from("comprobantes").remove(pArch);
  await admin.from("pagos").delete().eq("cliente_id", clienteId);
  await admin.from("facturas").delete().eq("cliente_id", clienteId);
  await admin.from("clientes_alquiler_hist").delete().eq("cliente_id", clienteId);
  await admin.from("clientes").delete().eq("id", clienteId);
});

async function cargarFactura(page: Page, d: { numero: string; fecha: string; vence: string; importe: string }) {
  await page.goto(`/clientes/${clienteId}/factura`);
  await page.getByLabel("Número de factura").fill(d.numero);
  await page.getByLabel("Fecha", { exact: true }).fill(d.fecha);
  await page.getByLabel("Vence (opcional)").fill(d.vence);
  await page.getByLabel("Importe").fill(d.importe);
}

async function cargarPago(page: Page, d: { importe: string; medio: string }) {
  await page.goto(`/clientes/${clienteId}/pago`);
  await page.getByLabel("Importe").fill(d.importe);
  await page.getByRole("button", { name: d.medio, exact: true }).click();
}

const cuenta = (page: Page) => page.getByRole("list", { name: "Facturas y pagos" });
const factura = (page: Page, numero: string) => cuenta(page).getByRole("listitem").filter({ hasText: `Factura N° ${numero}` });

test.describe("cuenta corriente", () => {
  test.setTimeout(180_000);

  test("6.1–6.6, 6.8, 6.10, 6.11 · facturas, pagos FIFO, saldo a favor y borrar un pago", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Se prueba en el celu");
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");

    // 6.3: sin monto ni fecha no deja guardar.
    await cargarFactura(page, { numero: "0001-00000101", fecha: "", vence: "", importe: "" });
    await page.getByRole("button", { name: "Guardar factura" }).click();
    await expect(page.getByText("Poné el importe.")).toBeVisible();
    await expect(page.getByText("Poné la fecha de la factura.")).toBeVisible();

    // 6.1: F1 con PDF.
    await cargarFactura(page, { numero: "0001-00000101", fecha: "2026-11-01", vence: "2026-11-10", importe: "50.000" });
    await page.locator('input[accept="application/pdf,image/*"]').setInputFiles({ name: "f1.pdf", mimeType: "application/pdf", buffer: PDF });
    await page.getByRole("button", { name: "Guardar factura" }).click();
    await expect(page).toHaveURL(/ver=cuenta/);
    await expect(factura(page, "0001-00000101")).toContainText("Vencida");
    await expect(factura(page, "0001-00000101").getByRole("link", { name: "Ver factura" })).toBeVisible();

    // 6.2: F2 con foto.
    await cargarFactura(page, { numero: "0001-00000102", fecha: "2026-12-01", vence: "2026-12-31", importe: "30000" });
    await page.locator('input[capture="environment"]').setInputFiles({ name: "f2.png", mimeType: "image/png", buffer: PNG });
    await page.getByRole("button", { name: "Guardar factura" }).click();
    await expect(factura(page, "0001-00000102")).toContainText("Impaga");
    const { data: f2 } = await admin.from("facturas").select("archivo_path").eq("cliente_id", clienteId).eq("numero", "0001-00000102").single();
    expect(f2?.archivo_path).toMatch(/\.jpg$/);

    // 6.4: número repetido.
    await cargarFactura(page, { numero: "0001-00000102", fecha: "2026-12-02", vence: "", importe: "1000" });
    await page.getByRole("button", { name: "Guardar factura" }).click();
    await expect(page.getByText("Ya existe la factura N° 0001-00000102 de este cliente.")).toBeVisible();

    // 6.5: pago de $60.000 por transferencia con comprobante.
    await cargarPago(page, { importe: "60.000", medio: "Transferencia" });
    await page.locator('input[capture="environment"]').setInputFiles({ name: "comp.png", mimeType: "image/png", buffer: PNG });
    await page.getByRole("button", { name: "Guardar pago" }).click();
    await expect(page).toHaveURL(/ver=cuenta/);
    await expect(factura(page, "0001-00000101")).toContainText("Pagada");
    await expect(factura(page, "0001-00000102")).toContainText("Parcial");
    await expect(factura(page, "0001-00000102")).toContainText("debe $20.000");
    await expect(page.getByText("Te debe", { exact: true }).filter({ visible: true })).toBeVisible();
    await expect(page.getByRole("main").getByText("$20.000", { exact: true }).filter({ visible: true }).first()).toBeVisible();

    // 6.14: recordatorio por WhatsApp.
    const wa = page.getByRole("link", { name: "Recordarle por WhatsApp" });
    await expect(wa).toHaveAttribute("href", /wa\.me\/5491153038409\?text=.*0001-00000102/);

    // 6.6: $20.000 en efectivo → al día.
    await cargarPago(page, { importe: "20000", medio: "Efectivo" });
    await page.getByRole("button", { name: "Guardar pago" }).click();
    await expect(page.getByText("Está al día").filter({ visible: true })).toBeVisible();

    // 6.8: más de lo que debe → avisa y deja guardar como saldo a favor.
    await cargarPago(page, { importe: "5.000", medio: "Efectivo" });
    await page.getByRole("button", { name: "Guardar pago" }).click();
    await expect(page.getByRole("alertdialog")).toContainText("$5.000 de saldo a favor");
    await page.getByRole("button", { name: "Guardar igual" }).click();
    await expect(page.getByText("Tiene saldo a favor").filter({ visible: true })).toBeVisible();

    // 6.10: borrar el pago de $60.000 con motivo → se recalcula.
    const pago60 = cuenta(page).getByRole("listitem").filter({ hasText: "Transferencia" });
    await pago60.getByRole("button", { name: "Borrar pago" }).click();
    await page.getByRole("alertdialog").getByRole("textbox").fill("Transferencia rebotada");
    await page.getByRole("alertdialog").getByRole("button", { name: "Borrar pago" }).click();
    await expect(pago60).toContainText("Borrado");
    await expect(page.getByText("Te debe", { exact: true }).filter({ visible: true })).toBeVisible();
    await expect(factura(page, "0001-00000101")).toContainText("Vencida · parcial");

    // 6.11: el más nuevo arriba, con el saldo después de cada uno.
    await expect(cuenta(page).getByRole("listitem").first()).toContainText("Pago");
    await expect(cuenta(page).getByRole("listitem").last()).toContainText("Factura N° 0001-00000101");
    await expect(cuenta(page).getByRole("listitem").last()).toContainText("Saldo: $50.000");
  });

  test("6.12 · deudores con días de atraso; el pago del empleado queda a confirmar", async ({ browser, page, isMobile }) => {
    test.skip(!isMobile, "Se prueba en el celu");
    // El empleado carga un cheque.
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const celu = await ctx.newPage();
    await entrarYCrearClave(celu, EMPLEADO.usuario, EMPLEADO.contrasena(), "2468");
    await celu.goto(`/clientes/${clienteId}`);
    await celu.getByRole("link", { name: "Cargar un pago" }).click();
    await expect(celu.getByText(/Lo confirma/).first()).toBeVisible();
    await celu.getByLabel("Importe").fill("10.000");
    await celu.getByRole("button", { name: "Cheque", exact: true }).click();
    await celu.getByLabel("Fecha de cobro del cheque").fill("2027-01-15");
    await celu.getByRole("button", { name: "Guardar pago" }).click();
    await expect(celu).toHaveURL(new RegExp(`/clientes/${clienteId}$`));
    await ctx.close();

    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/cobros?ver=deben");
    const fila = page.getByRole("list", { name: "Clientes que deben" }).getByRole("listitem").filter({ hasText: nombre });
    await expect(fila).toContainText(/\d+ días de atraso/);
    await expect(fila).toContainText("$55.000");

    await page.getByRole("link", { name: /Pagos a confirmar/ }).click();
    const pendiente = page.getByRole("list", { name: "Pagos a confirmar" }).getByRole("listitem").filter({ hasText: nombre });
    await expect(pendiente).toContainText("Cheque");
    await expect(pendiente).toContainText("se cobra el 15/01/2027");
    await pendiente.getByRole("button", { name: "Confirmar" }).click();
    await expect(pendiente).toHaveCount(0);

    await page.goto("/cobros?ver=deben");
    await expect(page.getByRole("list", { name: "Clientes que deben" }).getByRole("listitem").filter({ hasText: nombre })).toContainText("$45.000");
  });
});
