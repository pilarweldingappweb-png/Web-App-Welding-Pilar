import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

/**
 * Archivos de prueba para "Cargar varios clientes" (QA 14/12): facturas con el mismo formato que las de
 * ARCA (Facturador Móvil / Comprobantes en línea), un PDF escaneado (sin texto), un PDF con una lista, una
 * planilla con columnas raras y el .txt de ventas (RG 3685). Los usan los tests de unidad y los de pantalla.
 */

/** Dígito verificador del CUIT: "3071234567" → "30712345671". */
export function conDigito(diez: string): string {
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((a, p, i) => a + p * Number(diez[i]), 0);
  const v = 11 - (suma % 11);
  return diez + String(v === 11 ? 0 : v === 10 ? 9 : v);
}

export type Receptor = {
  /** "CUIT", "DNI" o null (consumidor final sin documento). */
  tipoDoc: "CUIT" | "DNI" | null;
  doc: string;
  nombre: string;
  iva: string;
  domicilio: string;
};

export const EMISOR = { cuit: conDigito("3071654321"), razon: "WELDING PILAR S.R.L.", domicilio: "Ruta 8 Km 54 - Pilar, Buenos Aires" };

function texto(p: PDFPage, f: PDFFont, t: string, x: number, y: number, tam = 9) {
  p.drawText(t, { x, y, size: tam, font: f, color: rgb(0, 0, 0) });
}

/** Una factura A/B con ORIGINAL, DUPLICADO y TRIPLICADO, con la disposición de las de ARCA. */
export async function facturaArca(r: Receptor, numero: number, letra: "A" | "B" = "A"): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const f = await pdf.embedFont(StandardFonts.Helvetica);
  const b = await pdf.embedFont(StandardFonts.HelveticaBold);
  for (const copia of ["ORIGINAL", "DUPLICADO", "TRIPLICADO"]) {
    const p = pdf.addPage([595, 842]);
    p.drawRectangle({ x: 20, y: 790, width: 555, height: 25, borderWidth: 1, borderColor: rgb(0, 0, 0) });
    texto(p, b, copia, 270, 798, 12);
    p.drawRectangle({ x: 20, y: 640, width: 555, height: 150, borderWidth: 1, borderColor: rgb(0, 0, 0) });
    texto(p, b, letra, 290, 755, 26);
    texto(p, b, letra === "A" ? "COD. 01" : "COD. 06", 280, 740, 8);
    // Emisor (izquierda) y datos del comprobante (derecha): renglones a la misma altura, como en ARCA.
    texto(p, b, "WELDING PILAR", 40, 760, 16);
    texto(p, b, "FACTURA", 340, 765, 16);
    texto(p, b, "Punto de Venta:", 340, 740);
    texto(p, f, "00003", 410, 740);
    texto(p, b, "Comp. Nro:", 460, 740);
    texto(p, f, String(numero).padStart(8, "0"), 510, 740);
    texto(p, b, "Fecha de Emisión:", 340, 722);
    texto(p, f, "10/12/2026", 425, 722);
    texto(p, b, "Razón Social:", 30, 710);
    texto(p, f, EMISOR.razon, 95, 710);
    texto(p, b, "CUIT:", 340, 704);
    texto(p, f, EMISOR.cuit, 370, 704);
    texto(p, b, "Domicilio Comercial:", 30, 692);
    texto(p, f, EMISOR.domicilio, 125, 692);
    texto(p, b, "Ingresos Brutos:", 340, 686);
    texto(p, f, EMISOR.cuit, 420, 686);
    texto(p, b, "Condición frente al IVA:", 30, 668);
    texto(p, b, "IVA Responsable Inscripto", 140, 668);
    texto(p, b, "Fecha de Inicio de Actividades:", 340, 668);
    texto(p, f, "01/03/2015", 485, 668);
    // Período
    p.drawRectangle({ x: 20, y: 615, width: 555, height: 22, borderWidth: 1, borderColor: rgb(0, 0, 0) });
    texto(p, b, "Período Facturado Desde:", 30, 622);
    texto(p, f, "01/11/2026", 150, 622);
    texto(p, b, "Hasta:", 220, 622);
    texto(p, f, "30/11/2026", 255, 622);
    texto(p, b, "Fecha de Vto. para el pago:", 340, 622);
    texto(p, f, "20/12/2026", 470, 622);
    // Receptor
    p.drawRectangle({ x: 20, y: 545, width: 555, height: 67, borderWidth: 1, borderColor: rgb(0, 0, 0) });
    if (r.tipoDoc) {
      texto(p, b, `${r.tipoDoc}:`, 30, 595);
      texto(p, f, r.doc, 65, 595);
    }
    texto(p, b, "Apellido y Nombre / Razón Social:", 200, 595);
    texto(p, f, r.nombre, 360, 595);
    texto(p, b, "Condición frente al IVA:", 30, 577);
    texto(p, f, r.iva, 140, 577);
    texto(p, b, "Domicilio:", 300, 577);
    texto(p, f, r.domicilio, 350, 577, 8);
    texto(p, b, "Condición de venta:", 30, 559);
    texto(p, f, "Cuenta Corriente", 125, 559);
    // Detalle y totales
    texto(p, b, "Código", 30, 520);
    texto(p, b, "Producto / Servicio", 90, 520);
    texto(p, b, "Cantidad", 330, 520);
    texto(p, b, "Precio Unit.", 400, 520);
    texto(p, b, "Subtotal", 500, 520);
    texto(p, f, "ALQ", 30, 500);
    texto(p, f, "Alquiler de tubos noviembre", 90, 500);
    texto(p, f, "2,00", 330, 500);
    texto(p, f, "11340,00", 400, 500);
    texto(p, f, "22680,00", 500, 500);
    texto(p, b, "Importe Total: $", 380, 120);
    texto(p, b, "27442,80", 500, 120);
    texto(p, b, "CAE N°:", 380, 60);
    texto(p, f, "76123456789012", 430, 60);
    texto(p, b, "Fecha de Vto. de CAE:", 380, 45);
    texto(p, f, "20/12/2026", 480, 45);
  }
  return pdf.save();
}

/** PDF "escaneado": solo dibujos, sin una letra de texto. */
export async function pdfEscaneado(): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const p = pdf.addPage([595, 842]);
  for (let i = 0; i < 40; i++) p.drawRectangle({ x: 40, y: 780 - i * 18, width: 300 + ((i * 37) % 200), height: 8, color: rgb(0.2, 0.2, 0.2) });
  return pdf.save();
}

/** PDF con una lista de clientes en columnas (nombre, CUIT, teléfono, dirección). */
export async function pdfLista(filas: [string, string, string, string][]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const f = await pdf.embedFont(StandardFonts.Helvetica);
  const b = await pdf.embedFont(StandardFonts.HelveticaBold);
  const p = pdf.addPage([842, 595]);
  texto(p, b, "Listado de clientes", 40, 550, 14);
  const xs = [40, 300, 420, 540];
  ["Nombre", "CUIT", "Teléfono", "Dirección"].forEach((t, i) => texto(p, b, t, xs[i]!, 515, 10));
  filas.forEach((fila, j) => fila.forEach((t, i) => texto(p, f, t, xs[i]!, 495 - j * 18, 10)));
  texto(p, f, "Página 1 de 1", 380, 30, 8);
  return pdf.save();
}

/** Renglón del .txt de ventas (RG 3685), de ancho fijo. */
export function renglonVentas(fecha: string, codigoDoc: string, doc: string, nombre: string, numero: number): string {
  return (
    fecha +
    "001" +
    "00003" +
    String(numero).padStart(20, "0") +
    String(numero).padStart(20, "0") +
    codigoDoc +
    doc.padStart(20, "0") +
    nombre.padEnd(30, " ").slice(0, 30) +
    "000000002744280" +
    "0".repeat(15 * 7) +
    "PES" +
    "0001000000" +
    "1" +
    " " +
    "000000000000000" +
    "20261220"
  );
}
