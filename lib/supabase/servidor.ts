import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "./tipos";
import { clavePublicaSupabase, urlSupabase } from "./entorno";

/**
 * Cliente de Supabase para Server Components, Server Actions y Route Handlers.
 * Actúa como el usuario de la sesión: la RLS decide qué ve.
 */
export async function supabaseServidor() {
  // Datos de cada pedido: nunca se prerenderizan (el cliente de Supabase lee la hora).
  await connection();
  const almacen = await cookies();
  return createServerClient<Database>(urlSupabase(), clavePublicaSupabase(), {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (lista) => {
        try {
          for (const { name, value, options } of lista) almacen.set(name, value, options);
        } catch {
          // En un Server Component no se pueden escribir cookies: el proxy ya refrescó la sesión.
        }
      },
    },
  });
}

export type Sesion = {
  id: string;
  nombre: string;
  rol: "duenio" | "empleado";
};

/** Usuario de la sesión con su perfil activo, o null. Una sola consulta por pedido (barras, menú y página la comparten). */
export const sesionActual = cache(async function sesionActual(): Promise<Sesion | null> {
  const supabase = await supabaseServidor();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims.sub;
  if (!id) return null;
  const { data: perfil } = await supabase
    .from("profiles")
    .select("nombre, rol, activo")
    .eq("id", id)
    .maybeSingle();
  if (!perfil || !perfil.activo) return null;
  return { id, nombre: perfil.nombre, rol: perfil.rol };
});
