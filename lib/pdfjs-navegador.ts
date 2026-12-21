import type { FacturaLeida } from "./factura-arca";
import { leerFacturaPdf } from "./factura-arca";
import { conPlazo, type PdfJs } from "./pdf-texto";

/** pdf.js se carga recién al leer un PDF: pesa y solo lo usan pocas pantallas. El worker se sirve desde /public. */
export async function pdfjsNavegador(): Promise<PdfJs> {
  const m = await import("pdfjs-dist");
  m.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  return m as unknown as PdfJs;
}

/** Lee el PDF de una factura de ARCA en el navegador. null si no es un PDF de ARCA o no se pudo leer a tiempo. */
export async function leerFacturaArchivo(archivo: File): Promise<FacturaLeida | null> {
  if (archivo.type !== "application/pdf" && !archivo.name.toLowerCase().endsWith(".pdf")) return null;
  try {
    const datos = new Uint8Array(await archivo.arrayBuffer());
    return await conPlazo(
      pdfjsNavegador().then((p) => leerFacturaPdf(p, datos)),
      20_000,
    );
  } catch {
    return null;
  }
}
