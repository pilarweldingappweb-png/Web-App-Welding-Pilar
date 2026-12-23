import type { PasoRonda } from "@/components/ui/RondaSteps";
import type { Database } from "./supabase/tipos";

type TipoMovimiento = Database["public"]["Enums"]["tipo_movimiento"];
type EstadoTubo = Database["public"]["Enums"]["estado_tubo"];

const DIA_MS = 86_400_000;

/** "AAAA-MM-DD" → días desde el 1/1/1970 (sin husos: son fechas de Argentina). */
function diaNumero(fecha: string): number {
  const [a, m, d] = fecha.slice(0, 10).split("-").map(Number) as [number, number, number];
  return Math.round(Date.UTC(a, m - 1, d) / DIA_MS);
}

export function diasEntreFechas(desde: string, hasta: string): number {
  return diaNumero(hasta) - diaNumero(desde);
}

export function sumarDias(fecha: string, dias: number): string {
  return new Date((diaNumero(fecha) + dias) * DIA_MS).toISOString().slice(0, 10);
}

/** Paso de la ronda (§5.4) según el estado y, si está en el galpón, cómo llegó. */
export function pasoRonda(estado: EstadoTubo, lleno = true): PasoRonda | null {
  switch (estado) {
    case "galpon_lleno":
      return "galpon";
    case "cliente":
      return "cliente";
    case "galpon_vacio":
      return "vuelve";
    case "camion":
      return lleno ? "galpon" : "vuelve";
    case "recarga":
      return "recarga";
    default:
      return null;
  }
}

/**
 * Meses de alquiler cumplidos en la estadía actual (§8.2: por cada 30 días cumplidos)
 * y la fecha en que se cumple el próximo.
 */
export function alquilerEstadia(desde: string, hoy: string, periodo = 30): { dias: number; meses: number; proximo: string } {
  const dias = Math.max(0, diasEntreFechas(desde, hoy));
  const meses = Math.floor(dias / periodo);
  return { dias, meses, proximo: sumarDias(desde, periodo * (meses + 1)) };
}

/**
 * Números de la hoja de vida (prueba 4.5): vueltas del año = entregas del año;
 * promedio de días por cliente = estadías que empezaron en el año, abiertas hasta hoy.
 */
export function estadisticasTubo(
  movimientos: { tipo: TipoMovimiento; fecha: string }[],
  estadias: { desde: string; hasta: string | null }[],
  hoy: string,
): { vueltas: number; promedioDias: number | null } {
  const anio = hoy.slice(0, 4);
  const vueltas = movimientos.filter((m) => m.tipo === "entrega" && m.fecha.startsWith(anio)).length;
  const delAnio = estadias.filter((e) => e.desde.startsWith(anio));
  const promedioDias = delAnio.length
    ? Math.round(delAnio.reduce((acc, e) => acc + diasEntreFechas(e.desde, e.hasta ?? hoy), 0) / delAnio.length)
    : null;
  return { vueltas, promedioDias };
}

export const TEXTO_MOVIMIENTO: Record<TipoMovimiento, string> = {
  alta: "Se cargó en el sistema",
  entrega: "Entregado",
  retiro: "Retirado vacío",
  carga_camion: "Cargado al camión",
  descarga_camion: "Bajado del camión",
  envio_recarga: "Salió a recargar",
  vuelta_recarga: "Volvió lleno de recarga",
  envio_prueba: "Salió a prueba hidráulica",
  vuelta_prueba: "Volvió de la prueba hidráulica",
  baja: "Dado de baja",
  // "Corrección", no "Ajuste": es lo que se entiende al leerlo (QA 14/12).
  ajuste: "Corrección",
};

/** Dónde quedó el tubo después de un movimiento sin cliente ("Últimos movimientos" del Inicio, QA 14/12). */
export const LUGAR_MOVIMIENTO: Partial<Record<TipoMovimiento, string>> = {
  alta: "Galpón",
  retiro: "Galpón",
  carga_camion: "Camión",
  descarga_camion: "Galpón",
  envio_recarga: "Recarga",
  vuelta_recarga: "Galpón",
  envio_prueba: "Prueba",
  vuelta_prueba: "Galpón",
};

export function linkMapa(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

/** Lo que queda en el historial si no se escribe el motivo de la baja: la base pide un texto (`falta_motivo`). */
export const MOTIVO_VACIO = "Sin motivo";
