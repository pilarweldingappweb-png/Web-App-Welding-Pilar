import type { EstadoTubo } from "./estados";
import { textoEstado } from "./estados";

export type TipoAviso =
  | "ph_vencida"
  | "deuda_vencida"
  | "pago_a_confirmar"
  | "faltante_camion"
  | "tanda_incompleta"
  | "ph_por_vencer"
  | "parado"
  | "sin_movimiento";

export type Aviso = {
  tipo: TipoAviso;
  tuboId: string | null;
  codigo: string | null;
  clienteId: string | null;
  cliente: string | null;
  telefono: string | null;
  fecha: string | null;
  dias: number;
  monto: number | null;
  refId: string | null;
  detalle: string | null;
  /** Tubo parado de un cliente que ya está en el recorrido de hoy: se muestra, pero no suma. */
  enRecorrido: boolean;
};

/** Orden de las secciones: lo más urgente arriba (prueba 8.2). */
export const ORDEN_AVISOS: TipoAviso[] = [
  "ph_vencida",
  "deuda_vencida",
  "pago_a_confirmar",
  "faltante_camion",
  "tanda_incompleta",
  "ph_por_vencer",
  "parado",
  "sin_movimiento",
];

export const TONO_AVISO: Record<TipoAviso, "peligro" | "alerta" | "oscura"> = {
  ph_vencida: "peligro",
  deuda_vencida: "peligro",
  pago_a_confirmar: "alerta",
  faltante_camion: "peligro",
  tanda_incompleta: "alerta",
  ph_por_vencer: "alerta",
  parado: "alerta",
  sin_movimiento: "oscura",
};

export function tituloSeccion(tipo: TipoAviso, umbrales: { parado: number; sinMovimiento: number }): string {
  switch (tipo) {
    case "ph_vencida":
      return "Prueba hidráulica vencida";
    case "deuda_vencida":
      return "Deudas vencidas";
    case "pago_a_confirmar":
      return "Pagos a confirmar";
    case "faltante_camion":
      return "Faltantes del camión";
    case "tanda_incompleta":
      return "Tandas que no volvieron";
    case "ph_por_vencer":
      return "Prueba hidráulica por vencer";
    case "parado":
      return `Parados hace más de ${umbrales.parado} días`;
    case "sin_movimiento":
      return "¿Dónde está este tubo?";
  }
}

const dia = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;
const dias = (n: number) => (n === 1 ? "1 día" : `${n} días`);

/** Dónde está el tubo, en palabras ("en Taller Gómez", "en el galpón, lleno"). */
export function lugarTubo(a: Pick<Aviso, "detalle" | "cliente">): string {
  const estados = ["galpon_lleno", "galpon_vacio", "cliente", "camion", "recarga", "prueba", "baja"];
  if (!a.detalle || !estados.includes(a.detalle)) return "";
  return textoEstado(a.detalle as EstadoTubo, a.cliente);
}

/** Título y bajada de cada aviso. */
export function textoAviso(a: Aviso, formatear: (n: number) => string): { titulo: string; bajada: string } {
  switch (a.tipo) {
    case "ph_vencida":
      return { titulo: `${a.codigo} · venció el ${dia(a.fecha!)}`, bajada: `${lugarTubo(a)}. No se puede entregar hasta hacerle la prueba.` };
    case "ph_por_vencer":
      return { titulo: `${a.codigo} · vence el ${dia(a.fecha!)}`, bajada: `Faltan ${dias(a.dias)}. ${lugarTubo(a)}.` };
    case "parado":
      return { titulo: `${a.codigo} en ${a.cliente}`, bajada: `Hace ${dias(a.dias)}${a.detalle === "paga" ? " · paga alquiler" : " · sin alquiler"}.` };
    case "sin_movimiento":
      return { titulo: `${a.codigo} · sin movimientos hace ${dias(a.dias)}`, bajada: `Último lugar: ${lugarTubo(a) || "sin datos"}.` };
    case "tanda_incompleta":
      return {
        titulo: `Falta ${a.codigo}`,
        bajada: `Tanda a ${a.detalle === "prueba" ? "prueba hidráulica" : "recarga"}${a.cliente ? ` (${a.cliente})` : ""}: tenía que volver el ${dia(a.fecha!)}.`,
      };
    case "faltante_camion":
      return { titulo: `Falta ${a.codigo}`, bajada: `No bajó del camión al cerrar el día ${dia(a.fecha!)}${a.cliente ? ` (${a.cliente})` : ""}.` };
    case "deuda_vencida":
      return { titulo: `${a.cliente} · ${formatear(a.monto ?? 0)}`, bajada: `Factura N° ${a.codigo} vencida el ${dia(a.fecha!)} (${dias(a.dias)} de atraso).` };
    case "pago_a_confirmar":
      return { titulo: `${a.cliente} · ${formatear(a.monto ?? 0)}`, bajada: `Pago del ${dia(a.fecha!)}, lo cargó el empleado.` };
  }
}

/** Agrupa por tipo, en el orden de urgencia, sin secciones vacías. */
export function agruparAvisos(avisos: Aviso[]): { tipo: TipoAviso; avisos: Aviso[] }[] {
  return ORDEN_AVISOS.map((tipo) => ({
    tipo,
    avisos: avisos.filter((a) => a.tipo === tipo).sort((x, y) => y.dias - x.dias),
  })).filter((g) => g.avisos.length > 0);
}

type FilaAviso = {
  tipo: string | null;
  tubo_id: string | null;
  codigo: string | null;
  cliente_id: string | null;
  cliente: string | null;
  telefono: string | null;
  fecha: string | null;
  dias: number | null;
  monto: number | null;
  ref_id: string | null;
  detalle: string | null;
  en_recorrido?: boolean | null;
};

export function leerAvisos(filas: FilaAviso[]): Aviso[] {
  return filas.flatMap((f) =>
    f.tipo && (ORDEN_AVISOS as string[]).includes(f.tipo)
      ? [{
          tipo: f.tipo as TipoAviso,
          tuboId: f.tubo_id,
          codigo: f.codigo,
          clienteId: f.cliente_id,
          cliente: f.cliente,
          telefono: f.telefono,
          fecha: f.fecha,
          dias: f.dias ?? 0,
          monto: f.monto === null ? null : Number(f.monto),
          refId: f.ref_id,
          detalle: f.detalle,
          enRecorrido: f.en_recorrido === true,
        }]
      : [],
  );
}

/**
 * Clave estable de un aviso, para saber si ya lo viste (el globito del menú cuenta solo los nuevos).
 * Lleva la fecha: si el mismo tubo vuelve a quedar parado en otra estadía, es un aviso nuevo.
 */
export function claveAviso(a: { tipo: string | null; tubo_id?: string | null; ref_id?: string | null; cliente_id?: string | null; fecha?: string | null }): string {
  return [a.tipo, a.tubo_id ?? "", a.ref_id ?? "", a.cliente_id ?? "", a.fecha ?? ""].join("|");
}

/** Avisos que suman al contador: todos menos los parados de clientes que ya están en el recorrido. */
export function cuentaParaAtender<T extends { tipo: string | null; en_recorrido?: boolean | null }>(filas: T[]): T[] {
  return filas.filter((f) => !(f.tipo === "parado" && f.en_recorrido === true));
}
