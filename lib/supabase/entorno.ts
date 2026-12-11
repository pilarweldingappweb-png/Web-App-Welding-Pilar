/** Variables públicas de Supabase (§13). Se leen literal para que Next las incruste en el cliente. */
export function urlSupabase(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) throw new Error("Falta NEXT_PUBLIC_SUPABASE_URL en el entorno.");
  return url;
}

export function clavePublicaSupabase(): string {
  const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!clave) throw new Error("Falta NEXT_PUBLIC_SUPABASE_ANON_KEY en el entorno.");
  return clave;
}
