"use client";

import { useCallback, useRef, useState } from "react";
import { codigoDeError, detalleDeError, frase } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import type { Database } from "@/lib/supabase/tipos";

export type TipoMovimiento = Database["public"]["Enums"]["tipo_movimiento"];

export type DatosMovimiento = {
  tubo: string;
  tipo: TipoMovimiento;
  cliente?: string | null;
  visita?: string | null;
  posicion?: { lat: number; lng: number; precision: number } | null;
  notas?: string | null;
  /** Retiro de un tubo que el cliente no usó: vuelve lleno (función `retirar_lleno`). */
  lleno?: boolean;
  /** Envío a recarga o prueba: la tanda que se está armando a la que va (si no, la elige la base). */
  tanda?: string;
};

export type ResultadoMovimiento =
  | { ok: true; estado: string }
  | { ok: false; codigo: "requiere_confirmacion"; detalle: string }
  | { ok: false; codigo: string; mensaje: string };

/**
 * Registra un movimiento (§6). La clave de idempotencia se conserva hasta que sale bien:
 * un reintento o un doble toque no duplican nada (§11, prueba 2.16).
 */
export function useMovimiento() {
  const clave = useRef<string | null>(null);
  const [procesando, setProcesando] = useState(false);

  const registrar = useCallback(async (d: DatosMovimiento, confirmado = false): Promise<ResultadoMovimiento> => {
    clave.current ??= crypto.randomUUID();
    setProcesando(true);
    try {
      const comunes = {
        p_tubo: d.tubo,
        p_cliente: d.cliente ?? undefined,
        p_visita: d.visita ?? undefined,
        p_lat: d.posicion?.lat,
        p_lng: d.posicion?.lng,
        p_precision: d.posicion?.precision,
        p_idempotency: clave.current,
        p_confirmado: confirmado,
      };
      const { data, error } = d.lleno && d.tipo === "retiro"
        ? await supabaseNavegador().rpc("retirar_lleno", comunes)
        : await supabaseNavegador().rpc("registrar_movimiento", { ...comunes, p_tipo: d.tipo, p_notas: d.notas ?? undefined, p_tanda: d.tanda });
      if (error) {
        const codigo = codigoDeError(error);
        if (codigo === "requiere_confirmacion") {
          return { ok: false, codigo, detalle: detalleDeError(error) ?? frase(codigo) };
        }
        if (codigo === "ph_vencida") {
          const vence = detalleDeError(error);
          return {
            ok: false,
            codigo,
            mensaje: vence
              ? `Este tubo tiene la prueba hidráulica vencida desde el ${vence}: no se puede entregar.`
              : frase(codigo),
          };
        }
        // Errores de negocio definitivos: la próxima vez es otro intento.
        if (codigo !== "sin_conexion" && codigo !== "desconocido") clave.current = null;
        const detalle = detalleDeError(error);
        return { ok: false, codigo, mensaje: codigo === "transicion_invalida" && detalle ? detalle : frase(codigo) };
      }
      clave.current = null;
      const estado = typeof data === "object" && data !== null && "estado" in data ? String(data.estado) : "";
      return { ok: true, estado };
    } catch (e) {
      // Si la llamada ni salió, casi siempre es la señal: se reintenta con la misma clave.
      const codigo = codigoDeError(e) === "desconocido" ? "sin_conexion" : codigoDeError(e);
      return { ok: false, codigo, mensaje: frase(codigo) };
    } finally {
      setProcesando(false);
    }
  }, []);

  /** Empezar de cero (otro tubo u otra acción). */
  const reiniciar = useCallback(() => {
    clave.current = null;
  }, []);

  return { registrar, procesando, reiniciar };
}
