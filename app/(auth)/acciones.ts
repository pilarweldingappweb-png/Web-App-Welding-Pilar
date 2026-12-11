"use server";

import { cookies } from "next/headers";
import { esquemaLogin, mailDeIngreso, type DatosLogin } from "@/lib/acceso";
import { COOKIE_DESBLOQUEO } from "@/lib/clave";
import { codigoDeError, frase } from "@/lib/errores";
import { supabaseServidor } from "@/lib/supabase/servidor";

export type ResultadoLogin = { ok: true } | { ok: false; error: string };

/** Mail o usuario + contraseña (§8.10). Sin @ se le agrega el dominio de usuarios. */
export async function iniciarSesion(datos: DatosLogin): Promise<ResultadoLogin> {
  const validado = esquemaLogin.safeParse(datos);
  if (!validado.success) return { ok: false, error: frase("credenciales") };

  const supabase = await supabaseServidor();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: mailDeIngreso(validado.data.usuario),
    password: validado.data.contrasena,
  });
  if (error || !data.user) return { ok: false, error: frase(codigoDeError(error)) };

  const { data: perfil } = await supabase
    .from("profiles")
    .select("activo")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!perfil?.activo) {
    await supabase.auth.signOut({ scope: "local" });
    return { ok: false, error: frase("desactivado") };
  }

  (await cookies()).delete(COOKIE_DESBLOQUEO);
  return { ok: true };
}

/** Cierra la sesión en este dispositivo. */
export async function cerrarSesion(): Promise<void> {
  const supabase = await supabaseServidor();
  await supabase.auth.signOut({ scope: "local" });
  (await cookies()).delete(COOKIE_DESBLOQUEO);
}
