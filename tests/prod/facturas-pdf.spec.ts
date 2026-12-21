import { cliente, db, expect, ir, test } from "./ayuda";
import { conDigito, facturaArca, pdfEscaneado } from "../archivos-importar";

/**
 * Subir facturas en PDF (Rubén, 21/12): PDF de ARCA inventados con el CUIT de un cliente QA-TEST.
 * Lee número, fecha e importe, encuentra el cliente por el CUIT, avisa lo que no puede cargar y guarda todas juntas.
 * Las facturas quedan en clientes QA-TEST y las borra el teardown.
 */
test.describe.configure({ mode: "serial" });

const CUIT = conDigito("2799999999");
const CUIT_DESCONOCIDO = conDigito("2788888888");

test("F11 · varias facturas en PDF: se cargan solas en la cuenta del cliente", async ({ page, problemas }, info) => {
  const id = cliente(1);
  const base = info.project.name === "mobile" ? 9001 : 9101;
  const { data: antes } = await db.from("clientes").select("cuit").eq("id", id).single();
  await db.from("clientes").update({ cuit: `${CUIT.slice(0, 2)}-${CUIT.slice(2, 10)}-${CUIT.slice(10)}` }).eq("id", id);
  try {
    const receptor = { tipoDoc: "CUIT" as const, doc: CUIT, nombre: "QA-TEST CLIENTE UNO", iva: "IVA Responsable Inscripto", domicilio: "Ruta 8 - Pilar, Buenos Aires" };
    const archivos = [
      { name: "factura-1.pdf", mimeType: "application/pdf", buffer: Buffer.from(await facturaArca(receptor, base)) },
      { name: "factura-2.pdf", mimeType: "application/pdf", buffer: Buffer.from(await facturaArca(receptor, base + 1)) },
      { name: "factura-1-otra-vez.pdf", mimeType: "application/pdf", buffer: Buffer.from(await facturaArca(receptor, base)) },
      { name: "otro-cuit.pdf", mimeType: "application/pdf", buffer: Buffer.from(await facturaArca({ ...receptor, doc: CUIT_DESCONOCIDO, nombre: "NADIE CONOCIDO" }, base + 2)) },
      { name: "escaneada.pdf", mimeType: "application/pdf", buffer: Buffer.from(await pdfEscaneado()) },
    ];
    await ir(page, "/facturas/pdf");
    await page.locator('input[type="file"]').setInputFiles(archivos);
    const lista = page.getByRole("list", { name: "Facturas elegidas" });
    await expect(page.getByRole("button", { name: "Guardar 2 facturas" })).toBeEnabled({ timeout: 30_000 });
    await expect(lista).toContainText(`00003-0000${base}`);
    await expect(lista).toContainText("está dos veces en la lista");
    await expect(lista).toContainText(`No encontramos el cliente (CUIT ${CUIT_DESCONOCIDO})`);
    await expect(lista).toContainText("No se pudo leer");
    await expect(page.getByText("$54.885,60")).toBeVisible();

    await page.getByRole("button", { name: "Guardar 2 facturas" }).click();
    await expect(page.getByText("Listo: 2 facturas cargadas.")).toBeVisible({ timeout: 30_000 });
    const { data: f } = await db.from("facturas").select("numero, fecha, vencimiento, periodo, importe, archivo_path").eq("cliente_id", id).in("numero", [`00003-0000${base}`, `00003-0000${base + 1}`]).order("numero");
    expect(f).toHaveLength(2);
    expect(f![0]).toMatchObject({ fecha: "2026-12-10", vencimiento: "2026-12-20", periodo: "2026-11", importe: 27442.8 });
    expect(f![0]!.archivo_path).toBeTruthy();

    // Otra vez el mismo PDF: avisa que ya estaba cargada y no la duplica.
    await page.getByRole("button", { name: "Subir más facturas" }).click();
    await page.locator('input[type="file"]').setInputFiles([archivos[0]!]);
    await expect(page.getByRole("list", { name: "Facturas elegidas" })).toContainText("ya estaba cargada", { timeout: 30_000 });
    await expect(page.getByRole("button", { name: "Guardar 0 facturas" })).toBeDisabled();
    expect(problemas).toEqual([]);
  } finally {
    await db.from("clientes").update({ cuit: antes?.cuit ?? null }).eq("id", id);
  }
});

test("F11 · Cargar factura con el PDF de ARCA: se llenan solos los datos", async ({ page }) => {
  const id = cliente(4);
  await ir(page, `/clientes/${id}/factura`);
  const pdf = await facturaArca({ tipoDoc: "CUIT", doc: CUIT_DESCONOCIDO, nombre: "NADIE CONOCIDO", iva: "IVA Responsable Inscripto", domicilio: "Pilar" }, 9201);
  await page.locator('input[type="file"][accept*="pdf"]').setInputFiles({ name: "f.pdf", mimeType: "application/pdf", buffer: Buffer.from(pdf) });
  await expect(page.getByLabel("Número de factura")).toHaveValue("00003-00009201", { timeout: 30_000 });
  await expect(page.getByLabel("Fecha", { exact: true })).toHaveValue("2026-12-10");
  await expect(page.getByLabel("Importe")).toHaveValue("27.442,80");
  // No se guarda: solo se mira que se llenó.
});
