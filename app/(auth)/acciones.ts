"use server";

import { cookies, headers } from "next/headers";
import { z } from "zod";
import { DOMINIO_USUARIOS, esquemaContrasenaNueva, esquemaLogin, mailDeIngreso, type DatosLogin } from "@/lib/acceso";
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

const esquemaMail = z.string().trim().toLowerCase().email();

/**
 * "Me olvidé la contraseña" del dueño (§8.10): le llega un mail con un link para poner una nueva.
 * Siempre contesta lo mismo, exista o no el mail, para no revelar quién usa la app.
 */
export async function pedirRecuperacion(mail: string): Promise<{ ok: boolean; error?: string }> {
  const validado = esquemaMail.safeParse(mail);
  if (!validado.success) return { ok: false, error: "Escribí tu mail, por ejemplo nombre@gmail.com." };
  if (validado.data.endsWith(`@${DOMINIO_USUARIOS}`)) {
    return { ok: false, error: "Los empleados no reciben mails: pedile una contraseña nueva al dueño." };
  }
  const h = await headers();
  const origen = h.get("origin") ?? `https://${h.get("host") ?? "localhost:3000"}`;
  const supabase = await supabaseServidor();
  const { error } = await supabase.auth.resetPasswordForEmail(validado.data, { redirectTo: `${origen}/auth/confirmar` });
  if (error && codigoDeError(error) === "demasiados_intentos") return { ok: false, error: frase("demasiados_intentos") };
  return { ok: true };
}

/** Contraseña nueva después de entrar con el link del mail. */
export async function guardarContrasenaNueva(contrasena: string): Promise<{ ok: boolean; error?: string }> {
  const validado = esquemaContrasenaNueva.safeParse(contrasena);
  if (!validado.success) return { ok: false, error: validado.error.issues[0]?.message ?? "Revisá la contraseña." };
  const supabase = await supabaseServidor();
  const { error } = await supabase.auth.updateUser({ password: validado.data });
  if (error) return { ok: false, error: frase(codigoDeError(error)) };
  (await cookies()).delete(COOKIE_DESBLOQUEO);
  return { ok: true };
}
