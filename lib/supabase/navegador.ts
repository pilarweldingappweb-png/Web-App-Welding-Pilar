"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./tipos";
import { clavePublicaSupabase, urlSupabase } from "./entorno";

let cliente: ReturnType<typeof createBrowserClient<Database>> | undefined;

/** Cliente de Supabase para Client Components (sesión en cookies, compartida con el servidor). */
export function supabaseNavegador() {
  cliente ??= createBrowserClient<Database>(urlSupabase(), clavePublicaSupabase());
  return cliente;
}
