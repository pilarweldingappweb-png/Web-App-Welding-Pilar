"use client";

/**
 * Lectura de etiquetas (§3, §10): `BarcodeDetector` nativo si existe y lee Code 128;
 * si no (iPhone), el ponyfill con zxing-wasm servido desde /zxing/ (sin CDN).
 */

export const FORMATOS = ["code_128", "code_39", "ean_13", "qr_code"] as const;

export type Lector = { detectar: (fuente: CanvasImageSource) => Promise<string[]> };

type DetectorMinimo = { detect: (fuente: CanvasImageSource) => Promise<{ rawValue: string }[]> };
type ClaseDetector = {
  new (opciones: { formats: string[] }): DetectorMinimo;
  getSupportedFormats: () => Promise<readonly string[]>;
};

function detectorNativo(): ClaseDetector | null {
  const posible = (globalThis as { BarcodeDetector?: ClaseDetector }).BarcodeDetector;
  return typeof posible === "function" ? posible : null;
}

let lectorCompartido: Promise<Lector> | null = null;

export function crearLector(): Promise<Lector> {
  lectorCompartido ??= (async () => {
    const nativo = detectorNativo();
    if (nativo) {
      try {
        const soportados = await nativo.getSupportedFormats();
        if (soportados.includes("code_128")) {
          const d = new nativo({ formats: FORMATOS.filter((f) => soportados.includes(f)) });
          return { detectar: async (f) => (await d.detect(f)).map((c) => c.rawValue) };
        }
      } catch {
        // Si el nativo falla, seguimos con zxing.
      }
    }
    const { BarcodeDetector, setZXingModuleOverrides } = await import("barcode-detector/ponyfill");
    setZXingModuleOverrides({
      locateFile: (ruta: string, prefijo: string) => (ruta.endsWith(".wasm") ? `/zxing/${ruta}` : prefijo + ruta),
    });
    const d = new BarcodeDetector({ formats: [...FORMATOS] });
    return { detectar: async (f) => (await d.detect(f as ImageBitmapSource)).map((c) => c.rawValue) };
  })();
  return lectorCompartido;
}

/** Acepta una lectura solo si se repite dos veces seguidas (§10: evita falsos positivos). */
export function crearConfirmador(): (lectura: string | null) => string | null {
  let anterior: string | null = null;
  return (lectura) => {
    if (!lectura) {
      anterior = null;
      return null;
    }
    if (lectura === anterior) {
      anterior = null;
      return lectura;
    }
    anterior = lectura;
    return null;
  };
}
