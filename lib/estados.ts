import type { Estado } from "@/components/ui/StatusBadge";

export type EstadoTubo = "galpon_lleno" | "galpon_vacio" | "cliente" | "camion" | "recarga" | "prueba" | "baja";

/** Textos y colores de cada estado del tubo (§8.1), siempre escritos. */
export const ESTADOS_TUBO: Record<EstadoTubo, { texto: string; tono: Estado }> = {
  galpon_lleno: { texto: "Lleno, en tu galpón", tono: "ok" },
  galpon_vacio: { texto: "Vacío, en tu galpón", tono: "neutro" },
  cliente: { texto: "En cliente", tono: "info" },
  camion: { texto: "Arriba del camión", tono: "info" },
  recarga: { texto: "En recarga", tono: "alerta" },
  prueba: { texto: "En prueba hidráulica", tono: "alerta" },
  baja: { texto: "Dado de baja", tono: "peligro" },
};

export function textoEstado(estado: EstadoTubo, cliente?: string | null): string {
  return estado === "cliente" && cliente ? `En ${cliente}` : ESTADOS_TUBO[estado].texto;
}

/**
 * Estado como se muestra en listas y fichas: un lleno en el galpón con la prueba vencida sigue contando como
 * lleno, pero se ve en rojo porque no se puede entregar (QA 14/12, igual que en Avisos).
 */
export function estadoVisible(t: { estado: EstadoTubo; cliente?: string | null; phVence?: string | null }, hoy: string): { texto: string; tono: Estado } {
  if (t.estado === "galpon_lleno" && t.phVence && t.phVence < hoy) return { texto: "Prueba vencida · no se puede entregar", tono: "peligro" };
  return { texto: textoEstado(t.estado, t.cliente), tono: ESTADOS_TUBO[t.estado].tono };
}

export type AccionTubo = "entrega" | "retiro" | "envio_recarga" | "vuelta_recarga" | "envio_prueba" | "carga_camion" | "descarga_camion";

/**
 * Opciones de "¿Qué hacés con este tubo?" (§9.5), con la más probable primero.
 * El empleado solo entrega, retira y carga o baja del camión (§7).
 */
export function accionesPosibles(estado: EstadoTubo, esDuenio: boolean): AccionTubo[] {
  const todas: Record<EstadoTubo, AccionTubo[]> = {
    galpon_lleno: ["entrega", "carga_camion", "envio_prueba"],
    camion: ["entrega", "descarga_camion", "envio_prueba"],
    galpon_vacio: ["envio_recarga", "entrega", "envio_prueba"],
    cliente: ["retiro", "entrega"],
    recarga: ["vuelta_recarga", "envio_prueba"],
    prueba: [],
    baja: [],
  };
  const permitidas: AccionTubo[] = esDuenio ? todas[estado] : todas[estado].filter((a) => ["entrega", "retiro", "carga_camion", "descarga_camion"].includes(a));
  return permitidas;
}

const DONDE: Record<EstadoTubo, string> = {
  galpon_lleno: "Lleno, en tu galpón",
  galpon_vacio: "Vacío, en tu galpón",
  cliente: "En un cliente",
  camion: "Arriba del camión",
  recarga: "En recarga",
  prueba: "En prueba hidráulica",
  baja: "Dado de baja",
};

/**
 * Benchmarking UX (Sortly): dónde está el tubo y desde cuándo, en una línea. «Lleno, en tu galpón hace 9 días»,
 * «En Cervecería Sur hace 43 días». Sin fecha (el empleado no ve los movimientos), solo dónde.
 */
export function dondeEsta(estado: EstadoTubo, cliente: string | null, dias: number | null): string {
  const donde = estado === "cliente" && cliente ? `En ${cliente}` : DONDE[estado];
  if (dias === null || estado === "baja") return donde;
  return `${donde} ${desdeCuando(dias)}`;
}

/** "desde hoy", "desde ayer" o "hace N días". */
export function desdeCuando(dias: number): string {
  return dias <= 0 ? "desde hoy" : dias === 1 ? "desde ayer" : `hace ${dias} días`;
}
