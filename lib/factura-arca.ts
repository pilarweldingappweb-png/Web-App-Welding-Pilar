import { esFacturaArca, receptorDeFactura, type Renglon } from "./importar-fuentes";
import { paginasDePdf, type PdfJs } from "./pdf-texto";

/**
 * Datos de una factura de ARCA (Comprobantes en línea / Facturador Móvil) leídos de su PDF (Rubén, 21/12):
 * "genero el PDF en ARCA, lo subo a la aplicación y no tengo que cargar factura por factura".
 * Las facturas de ARCA tienen etiquetas fijas ("Punto de Venta:", "Comp. Nro:", "Fecha de Emisión:",
 * "Importe Total: $"...). Cada PDF trae ORIGINAL, DUPLICADO y TRIPLICADO: se lee solo la primera página.
 */
export type FacturaLeida = {
  /** "FACTURA", "NOTA DE CRÉDITO" o "NOTA DE DÉBITO". */
  tipo: string;
  /** Letra del comprobante (A, B, C, M), si se encontró. */
  letra: string | null;
  /** "00001-00006110": punto de venta y número, como en ARCA. */
  numero: string;
  /** Fecha de emisión, AAAA-MM-DD. */
  fecha: string;
  /** "Fecha de Vto. para el pago" (solo en facturas de servicios), AAAA-MM-DD. */
  vencimiento: string | null;
  /** "Período Facturado Desde" como mes, AAAA-MM. */
  periodo: string | null;
  /** CUIT del cliente (11 números), o null si es consumidor final o tiene DNI. */
  cuit: string | null;
  /** Nombre del cliente tal como está en la factura. */
  nombreCliente: string | null;
  /** Importe total en pesos. */
  importe: number;
};

const fechaIso = (dma: string | undefined): string | null => {
  const m = dma?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};

/** "262013,40" o "1.262.013,40" → 1262013.4 */
export function montoArca(texto: string): number | null {
  const limpio = texto.trim().replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) return null;
  return Number(limpio);
}

/** Datos de la página de una factura de ARCA, o null si no es una factura que se pueda leer. */
export function datosDeFacturaArca(texto: string): FacturaLeida | null {
  if (!esFacturaArca(texto)) return null;
  const nro = texto.match(/Punto\s+de\s+Venta\s*:\s*(\d{1,5})\s+Comp\.\s*Nro\s*:\s*(\d{1,8})/i);
  const fecha = fechaIso(texto.match(/Fecha\s+de\s+Emisi[oó]n\s*:\s*(\d{2}\/\d{2}\/\d{4})/i)?.[1]);
  const total = texto.match(/Importe\s+Total\s*:\s*\$\s*([\d.]+,\d{2})/i);
  const importe = total ? montoArca(total[1]!) : null;
  if (!nro || !fecha || importe === null) return null;

  const tipo = texto.match(/\b(FACTURA|NOTA\s+DE\s+CR[ÉE]DITO|NOTA\s+DE\s+D[ÉE]BITO)\b/)?.[1]?.replace(/\s+/g, " ").replace("CREDITO", "CRÉDITO").replace("DEBITO", "DÉBITO") ?? "FACTURA";
  // La letra va sola en su celda, en el encabezado ("WELDING PILAR S.A.S.   A   FACTURA").
  const letra = texto.split("\n").slice(0, 6).flatMap((r) => r.split(/\s{3,}/)).find((c) => /^[ABCM]$/.test(c.trim()))?.trim() ?? null;
  const desde = fechaIso(texto.match(/Per[ií]odo\s+Facturado\s+Desde\s*:\s*(\d{2}\/\d{2}\/\d{4})/i)?.[1]);
  const receptor = receptorDeFactura(texto);

  return {
    tipo,
    letra,
    numero: `${nro[1]!.padStart(5, "0")}-${nro[2]!.padStart(8, "0")}`,
    fecha,
    vencimiento: fechaIso(texto.match(/Fecha\s+de\s+Vto\.\s+para\s+el\s+pago\s*:\s*(\d{2}\/\d{2}\/\d{4})/i)?.[1]),
    periodo: desde ? desde.slice(0, 7) : null,
    cuit: receptor?.fila.cuit ?? null,
    nombreCliente: receptor?.fila.nombre ?? null,
    importe,
  };
}

/** Texto de una página armado con sus renglones, como lo usa el lector de clientes. */
export const textoDePagina = (renglones: Renglon[]) => renglones.map((r) => r.texto).join("\n");

/** Lee el PDF de una factura de ARCA (primera página). null si no se pudo leer como factura. */
export async function leerFacturaPdf(pdfjs: PdfJs, datos: Uint8Array): Promise<FacturaLeida | null> {
  const paginas = await paginasDePdf(pdfjs, datos);
  const primera = paginas[0];
  return primera ? datosDeFacturaArca(textoDePagina(primera)) : null;
}

/** "20-23927405-7" o "20239274057" → "20239274057", para comparar CUIT. */
export const soloNumeros = (cuit: string | null | undefined) => (cuit ?? "").replace(/\D/g, "");
