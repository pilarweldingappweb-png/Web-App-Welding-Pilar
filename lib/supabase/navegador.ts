"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./tipos";
import { marcarSinSesion } from "@/lib/sesion-perdida";
import { clavePublicaSupabase, urlSupabase } from "./entorno";

let cliente: ReturnType<typeof createBrowserClient<Database>> | undefined;

/** Más que esto sin respuesta es señal mala: se corta y se avisa "Sin conexión" (§11). */
const ESPERA_MAXIMA_MS = 25_000;

/**
 * fetch que no se queda colgado: sin red falla enseguida y con red mala corta a los 25 s (salvo subidas).
 * Así el botón deja de girar y aparece el aviso con Reintentar (el reintento usa el mismo idempotency_key).
 */
export const fetchConCorte: typeof fetch = (entrada, opciones) => {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return Promise.reject(new TypeError("Failed to fetch"));
  }
  // Subir una foto o un PDF con poca señal puede tardar más: ahí no se corta.
  const url = typeof entrada === "string" ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
  if (url.includes("/rest/v1/")) {
    // Sin token del usuario, supabase-js manda la clave pública (o nada) como Authorization.
    const cabeceras = new Headers(opciones?.headers ?? (entrada instanceof Request ? entrada.headers : undefined));
    const auth = cabeceras.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    marcarSinSesion(!auth || auth === cabeceras.get("apikey") || auth === clavePublicaSupabase());
  }
  if (url.includes("/storage/v1/")) return fetch(entrada, opciones);
  const corte = AbortSignal.timeout(ESPERA_MAXIMA_MS);
  const signal = opciones?.signal ? AbortSignal.any([opciones.signal, corte]) : corte;
  return fetch(entrada, { ...opciones, signal });
};

/** Cliente de Supabase para Client Components (sesión en cookies, compartida con el servidor). */
export function supabaseNavegador() {
  cliente ??= createBrowserClient<Database>(urlSupabase(), clavePublicaSupabase(), { global: { fetch: fetchConCorte } });
  return cliente;
}
