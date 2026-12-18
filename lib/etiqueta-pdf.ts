import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { modulosCode128 } from "./code128";
import { textoPdf } from "./remito-pdf";

const MM = 72 / 25.4;
/** Etiqueta de 100 × 50 mm (§9.10). El tamaño se puede cambiar si la impresora usa otro rollo. */
export const ETIQUETA_MM = { ancho: 100, alto: 50 } as const;

export type DatosEtiqueta = { codigo: string; gas: string; capacidad: string | null; negocio: string };

/** PDF de una etiqueta con el código de barras Code 128 del código que ya tiene el tubo. */
export async function generarPdfEtiqueta(d: DatosEtiqueta): Promise<Uint8Array> {
  return generarPdfEtiquetas([d]);
}

/** Varias etiquetas en un solo PDF, una por página (alta de una tanda, 18/12). */
export async function generarPdfEtiquetas(lista: DatosEtiqueta[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(lista.length === 1 ? `Etiqueta ${lista[0]!.codigo}` : `${lista.length} etiquetas`);
  const negrita = await pdf.embedFont(StandardFonts.HelveticaBold);
  const mono = await pdf.embedFont(StandardFonts.CourierBold);
  for (const d of lista) dibujarEtiqueta(pdf, d, negrita, mono);
  return pdf.save();
}

function dibujarEtiqueta(pdf: PDFDocument, d: DatosEtiqueta, negrita: PDFFont, mono: PDFFont): void {
  const ancho = ETIQUETA_MM.ancho * MM;
  const alto = ETIQUETA_MM.alto * MM;
  const pagina = pdf.addPage([ancho, alto]);
  const negro = rgb(0, 0, 0);

  const negocio = textoPdf(d.negocio);
  pagina.drawText(negocio, { x: 5 * MM, y: alto - 7 * MM, size: 9, font: negrita, color: negro });
  const detalle = textoPdf(`${d.gas}${d.capacidad ? ` · ${d.capacidad}` : ""}`);
  const anchoDetalle = negrita.widthOfTextAtSize(detalle, 9);
  pagina.drawText(detalle, { x: ancho - 5 * MM - anchoDetalle, y: alto - 7 * MM, size: 9, font: negrita, color: negro });

  // Barras: ocupan 90 mm de ancho como máximo, con su zona en blanco incluida.
  const modulos = modulosCode128(d.codigo);
  const modulo = Math.min(0.6 * MM, (90 * MM) / modulos.length);
  const anchoBarras = modulo * modulos.length;
  const x0 = (ancho - anchoBarras) / 2;
  const yBarras = 14 * MM;
  const altoBarras = 24 * MM;
  let i = 0;
  while (i < modulos.length) {
    if (!modulos[i]) {
      i++;
      continue;
    }
    let j = i;
    while (j < modulos.length && modulos[j]) j++;
    pagina.drawRectangle({ x: x0 + i * modulo, y: yBarras, width: (j - i) * modulo, height: altoBarras, color: negro });
    i = j;
  }

  const codigo = textoPdf(d.codigo);
  const tam = 16;
  const anchoCodigo = mono.widthOfTextAtSize(codigo, tam);
  pagina.drawText(codigo, { x: (ancho - anchoCodigo) / 2, y: 6 * MM, size: tam, font: mono, color: negro });
}
