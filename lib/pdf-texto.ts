import type { Renglon } from "./importar-fuentes";

/**
 * Texto de un PDF con pdf.js, armado en renglones (QA 14/12). Lo que está en el mismo alto es un renglón; si
 * entre dos pedazos hay un hueco grande, empieza otra celda (columnas de una tabla o etiquetas de una factura).
 * Recibe el módulo de pdf.js para poder usarlo en el navegador ("pdfjs-dist", con su worker en /public/pdfjs)
 * y en los tests de Node ("pdfjs-dist/legacy/build/pdf.mjs").
 */

type Item = { str: string; transform: number[]; width: number; height: number };
type Pagina = { getTextContent: () => Promise<{ items: unknown[] }> };
type Documento = { numPages: number; getPage: (n: number) => Promise<Pagina>; destroy: () => Promise<void> };
export type PdfJs = {
  getDocument: (src: { data: Uint8Array; isEvalSupported?: boolean; useSystemFonts?: boolean }) => { promise: Promise<Documento> };
};

const esItem = (x: unknown): x is Item =>
  typeof x === "object" && x !== null && "str" in x && "transform" in x && Array.isArray((x as Item).transform);

export function renglonesDeItems(items: Item[]): Renglon[] {
  const conTexto = items.filter((i) => i.str.trim() !== "");
  // De arriba hacia abajo y de izquierda a derecha.
  conTexto.sort((a, b) => b.transform[5]! - a.transform[5]! || a.transform[4]! - b.transform[4]!);
  const grupos: Item[][] = [];
  for (const it of conTexto) {
    const y = it.transform[5]!;
    const alto = Math.max(4, it.height || Math.abs(it.transform[3]!) || 10);
    const g = grupos.at(-1);
    if (g && Math.abs(g[0]!.transform[5]! - y) <= alto * 0.45) g.push(it);
    else grupos.push([it]);
  }
  return grupos.map((g) => {
    g.sort((a, b) => a.transform[4]! - b.transform[4]!);
    const celdas: string[] = [];
    const xs: number[] = [g[0]!.transform[4]!];
    let actual = "";
    let finAnterior: number | null = null;
    for (const it of g) {
      const x = it.transform[4]!;
      const alto = Math.max(4, it.height || Math.abs(it.transform[3]!) || 10);
      const hueco = finAnterior === null ? 0 : x - finAnterior;
      if (finAnterior !== null && hueco > alto * 1.2) {
        celdas.push(actual.trim());
        xs.push(x);
        actual = it.str;
      } else {
        actual += (finAnterior !== null && hueco > alto * 0.15 && !actual.endsWith(" ") && !it.str.startsWith(" ") ? " " : "") + it.str;
      }
      finAnterior = x + it.width;
    }
    celdas.push(actual.trim());
    const limpias = celdas.flatMap((c, i) => (c ? [{ c, x: xs[i]! }] : []));
    return { texto: limpias.map((l) => l.c).join("   "), celdas: limpias.map((l) => l.c), xs: limpias.map((l) => l.x) };
  });
}

/** Páginas del PDF como renglones. Un PDF escaneado (solo imágenes) devuelve páginas sin renglones. */
export async function paginasDePdf(pdfjs: PdfJs, datos: Uint8Array): Promise<Renglon[][]> {
  const doc = await pdfjs.getDocument({ data: datos, isEvalSupported: false, useSystemFonts: false }).promise;
  try {
    const paginas: Renglon[][] = [];
    for (let n = 1; n <= Math.min(doc.numPages, 200); n++) {
      const p = await doc.getPage(n);
      const contenido = await p.getTextContent();
      paginas.push(renglonesDeItems(contenido.items.filter(esItem)));
    }
    return paginas;
  } finally {
    await doc.destroy();
  }
}

/** Corta una espera larga: nunca quedarse "leyendo" sin respuesta. */
export function conPlazo<T>(promesa: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolver, rechazar) => {
    const t = setTimeout(() => rechazar(new Error("plazo")), ms);
    promesa.then(
      (v) => {
        clearTimeout(t);
        resolver(v);
      },
      (e: unknown) => {
        clearTimeout(t);
        rechazar(e instanceof Error ? e : new Error(String(e)));
      },
    );
  });
}
