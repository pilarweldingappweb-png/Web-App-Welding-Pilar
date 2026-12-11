import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./tipos";
import { urlSupabase } from "./entorno";

/**
 * Cliente con la service role: saltea la RLS. Solo del lado servidor (§7), y solo después de
 * verificar que quien pide es el dueño (o para validar el token del remito público).
 */
export function supabaseAdmin() {
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!clave) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY en el entorno del servidor.");
  return createClient<Database>(urlSupabase(), clave, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
