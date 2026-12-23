"use client";

import { esSoloNumeros } from "@/lib/codigo";
import { codigoDeError, detalleDeError, frase } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import type { TipoMovimiento } from "./useMovimiento";

export type TuboLeido = { id: string; codigo: string; gas: string; capacidad: string | null; estado: string };

export type ResultadoPorCodigo =
  | { ok: true; tubo: TuboLeido; estado: string }
  | { ok: false; tubo: TuboLeido | null; codigo: string; mensaje: string };

/** Dos tubos con el mismo número (uno nuestro y uno de un cliente): hay que escribir el código completo. */
class NumeroRepetido extends Error {}

/** Busca el tubo por lo leído o escrito. */
export async function buscarTubo(texto: string): Promise<TuboLeido | null> {
  const { data, error } = await supabaseNavegador().rpc("buscar_tubo", { p_texto: texto });
  if (error) throw error;
  if (data && data.length > 1 && esSoloNumeros(texto))
    throw new NumeroRepetido(`Hay más de un tubo con ese número: ${data.map((x) => x.codigo).join(", ")}. Escribí el código completo.`);
  const t = data?.[0];
  return t?.id && t.codigo ? { id: t.id, codigo: t.codigo, gas: t.gas ?? "", capacidad: t.capacidad, estado: t.estado ?? "" } : null;
}

/**
 * Escaneo en serie (tandas, camión): busca el tubo y registra el movimiento.
 * Cada lectura lleva su propia clave de idempotencia; leer dos veces el mismo tubo
 * no lo mueve dos veces porque el estado ya cambió.
 */
export async function registrarPorCodigo(
  texto: string,
  tipo: TipoMovimiento,
  extra: { tanda?: string; phNueva?: string; certificado?: string | null; filtro?: (t: TuboLeido) => string | null; confirmado?: boolean } = {},
): Promise<ResultadoPorCodigo> {
  let tubo: TuboLeido | null = null;
  try {
    tubo = await buscarTubo(texto);
    if (!tubo) return { ok: false, tubo: null, codigo: "tubo_no_existe", mensaje: `No encontramos el tubo ${texto}.` };
    const motivo = extra.filtro?.(tubo);
    if (motivo) return { ok: false, tubo, codigo: "filtro", mensaje: motivo };
    const { data, error } = await supabaseNavegador().rpc("registrar_movimiento", {
      p_tubo: tubo.id,
      p_tipo: tipo,
      p_idempotency: crypto.randomUUID(),
      p_tanda: extra.tanda,
      p_ph_nueva: extra.phNueva,
      p_certificado_path: extra.certificado ?? undefined,
      p_confirmado: extra.confirmado ?? false,
    });
    if (error) {
      const codigo = codigoDeError(error);
      const detalle = detalleDeError(error);
      // "Figura vacío…", "La prueba vence en 18 días…": el detalle dice qué hay que confirmar.
      return { ok: false, tubo, codigo, mensaje: (codigo === "transicion_invalida" || codigo === "requiere_confirmacion") && detalle ? detalle : frase(codigo) };
    }
    const estado = typeof data === "object" && data !== null && "estado" in data ? String(data.estado) : "";
    return { ok: true, tubo, estado };
  } catch (e) {
    if (e instanceof NumeroRepetido) return { ok: false, tubo: null, codigo: "numero_repetido", mensaje: e.message };
    const codigo = codigoDeError(e);
    return { ok: false, tubo, codigo, mensaje: frase(codigo === "desconocido" ? "sin_conexion" : codigo) };
  }
}
