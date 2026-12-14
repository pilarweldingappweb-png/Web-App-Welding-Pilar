"use client";

/**
 * Lectura de etiquetas (§3, §10): `BarcodeDetector` nativo si existe y lee Code 128 (Android);
 * si no (iPhone), zxing-wasm directo, con el .wasm servido desde /zxing/ (sin CDN; el service worker lo
 * guarda). Solo Code 128 y QR, con tryHarder y probando la imagen girada (etiqueta de costado).
 *
 * QA 14/12 (iPhone no leía nada): se usa zxing-wasm sin el ponyfill para controlar las opciones y saber
 * si el .wasm cargó; el resultado se expone en `estadoLector()` para el modo diagnóstico.
 */

export const FORMATOS = ["code_128", "qr_code"] as const;

export type TipoLector = "nativo" | "zxing";
export type Lector = { tipo: TipoLector; detectar: (imagen: ImageData) => Promise<string[]> };

/** Para /escanear?debug=1. */
export type EstadoLector = {
  tipo: TipoLector | null;
  wasm: "no hace falta" | "cargando" | "cargado" | "error";
  wasmMs: number | null;
  error: string | null;
  /** Versión de zxing-wasm, cuando se usa. */
  version?: string;
};

type DetectorMinimo = { detect: (fuente: ImageData) => Promise<{ rawValue: string }[]> };
type ClaseDetector = {
  new (opciones: { formats: string[] }): DetectorMinimo;
  getSupportedFormats: () => Promise<readonly string[]>;
};

const RUTA_WASM = "/zxing/";

let estado: EstadoLector = { tipo: null, wasm: "cargando", wasmMs: null, error: null };
export function estadoLector(): EstadoLector {
  return estado;
}

function detectorNativo(): ClaseDetector | null {
  const posible = (globalThis as { BarcodeDetector?: ClaseDetector }).BarcodeDetector;
  return typeof posible === "function" ? posible : null;
}

async function lectorNativo(): Promise<Lector | null> {
  const nativo = detectorNativo();
  if (!nativo) return null;
  try {
    const soportados = await nativo.getSupportedFormats();
    if (!soportados.includes("code_128")) return null;
    const d = new nativo({ formats: FORMATOS.filter((f) => soportados.includes(f)) });
    return { tipo: "nativo", detectar: async (img) => (await d.detect(img)).map((c) => c.rawValue) };
  } catch {
    return null; // Si el nativo falla, seguimos con zxing.
  }
}

async function lectorZxing(): Promise<Lector> {
  const inicio = performance.now();
  estado = { tipo: "zxing", wasm: "cargando", wasmMs: null, error: null };
  const { prepareZXingModule, readBarcodes, ZXING_WASM_VERSION } = await import("zxing-wasm/reader");
  estado = { ...estado, version: ZXING_WASM_VERSION };
  await prepareZXingModule({
    overrides: { locateFile: (ruta: string, prefijo: string) => (ruta.endsWith(".wasm") ? `${RUTA_WASM}${ruta}` : prefijo + ruta) },
    fireImmediately: true,
  });
  estado = { tipo: "zxing", wasm: "cargado", wasmMs: Math.round(performance.now() - inicio), error: null, version: ZXING_WASM_VERSION };
  const opciones = {
    formats: ["Code128", "QRCode"] as ("Code128" | "QRCode")[],
    tryHarder: true,
    tryRotate: true,
    tryInvert: true,
    tryDownscale: true,
    maxNumberOfSymbols: 1,
  };
  return {
    tipo: "zxing",
    detectar: async (img) => (await readBarcodes(img, opciones)).filter((r) => r.isValid && r.text).map((r) => r.text),
  };
}

let lectorCompartido: Promise<Lector> | null = null;

export function crearLector(): Promise<Lector> {
  lectorCompartido ??= (async () => {
    const nativo = await lectorNativo();
    if (nativo) {
      estado = { tipo: "nativo", wasm: "no hace falta", wasmMs: null, error: null };
      return nativo;
    }
    try {
      return await lectorZxing();
    } catch (e) {
      estado = { ...estado, tipo: "zxing", wasm: "error", wasmMs: null, error: e instanceof Error ? e.message : String(e) };
      lectorCompartido = null; // la próxima vez se reintenta
      throw e;
    }
  })();
  return lectorCompartido;
}

/** Códigos de nuestras etiquetas: P + número + WP (P1110087WP). */
const PATRON_TUBO = /^P\d{4,}WP$/i;

/**
 * Acepta una lectura: si tiene el formato de nuestras etiquetas, con una sola alcanza (QA 14/12: en el
 * iPhone cada análisis tarda y dos iguales seguidas casi no pasaban). Otra cosa (un QR, un número suelto)
 * tiene que repetirse dos veces seguidas (§10: evita falsos positivos).
 */
export function crearConfirmador(): (lectura: string | null) => string | null {
  let anterior: string | null = null;
  return (lectura) => {
    if (!lectura) {
      anterior = null;
      return null;
    }
    if (PATRON_TUBO.test(lectura) || lectura === anterior) {
      anterior = null;
      return lectura;
    }
    anterior = lectura;
    return null;
  };
}
