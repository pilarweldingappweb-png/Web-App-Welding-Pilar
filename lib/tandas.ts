import { z } from "zod";
import { diasEntreFechas } from "./hoja-de-vida";

export type Tanda = {
  id: string;
  tipo: "recarga" | "prueba";
  destino: string | null;
  salida: string;
  vueltaEstimada: string | null;
  cerrada: boolean;
  /** Armando (por salir, acepta tubos) → afuera (ya no acepta) → volvió (QA 13/12). */
  estado: EstadoTanda;
  items: { tuboId: string; codigo: string; gas: string; volvio: boolean }[];
};

export const TITULO_TANDA = { recarga: "A recarga", prueba: "A prueba hidráulica" } as const;

export type EstadoTanda = "armando" | "afuera" | "volvio";
/** Estado para la tarjeta: "afuera" dice adónde fue (auditoría 20/12: una tanda de prueba no está "en recarga"). */
export function textoEstadoTanda(estado: EstadoTanda, tipo: keyof typeof TITULO_TANDA): string {
  if (estado === "armando") return "Armando, por salir";
  if (estado === "volvio") return "Volvió";
  return tipo === "recarga" ? "En recarga" : "En prueba hidráulica";
}

/** "hoy", "hace 1 día", "hace N días". */
export function haceDias(dias: number): string {
  return dias <= 0 ? "hoy" : dias === 1 ? "hace 1 día" : `hace ${dias} días`;
}

/** Días fuera y avance contra lo estimado (§9.17). */
export function avanceTanda(t: Pick<Tanda, "salida" | "vueltaEstimada">, hoy: string): { dias: number; estimados: number | null; atrasada: boolean } {
  const dias = Math.max(0, diasEntreFechas(t.salida, hoy));
  const estimados = t.vueltaEstimada ? Math.max(1, diasEntreFechas(t.salida, t.vueltaEstimada)) : null;
  return { dias, estimados, atrasada: t.vueltaEstimada !== null && hoy > t.vueltaEstimada };
}

/** Los que faltan volver, solo si ya volvió alguno (prueba 4.8). */
export function faltantesTanda(t: Pick<Tanda, "items">): Tanda["items"] {
  const volvio = t.items.some((i) => i.volvio);
  return volvio ? t.items.filter((i) => !i.volvio) : [];
}

export const esquemaTandaNueva = z.object({
  tipo: z.enum(["recarga", "prueba"]),
  destino: z.string().trim().max(80, "Es demasiado largo."),
  vueltaEstimada: z.string().refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Revisá la fecha."),
});
export type DatosTandaNueva = z.infer<typeof esquemaTandaNueva>;
