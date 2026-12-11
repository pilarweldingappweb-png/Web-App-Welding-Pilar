"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  esquemaCambioContrasena,
  esquemaUsuarioNuevo,
  mailDeIngreso,
  type DatosUsuarioNuevo,
} from "@/lib/acceso";
import { codigoDeError, frase } from "@/lib/errores";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServidor } from "@/lib/supabase/servidor";

export type Resultado = { ok: true } | { ok: false; error: string };

/** "Para siempre" en Supabase Auth: el usuario desactivado no puede entrar ni renovar la sesión. */
const BLOQUEO_PERMANENTE = "876000h";

/** Cada acción vuelve a verificar que quien llama sea el dueño activo (§7: la UI no es la barrera). */
async function exigirDuenio(): Promise<boolean> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase.rpc("es_duenio");
  return !error && data === true;
}

/** Solo se administran empleados desde acá: el dueño no se toca a sí mismo. */
async function esEmpleado(id: string): Promise<boolean> {
  const { data } = await supabaseAdmin().from("profiles").select("rol").eq("id", id).maybeSingle();
  return data?.rol === "empleado";
}

/** Crea un empleado con nombre, usuario y contraseña, sin mail (§8.10). */
export async function crearEmpleado(datos: DatosUsuarioNuevo): Promise<Resultado> {
  if (!(await exigirDuenio())) return { ok: false, error: frase("sin_permiso") };
  const validado = esquemaUsuarioNuevo.safeParse(datos);
  if (!validado.success) return { ok: false, error: validado.error.issues[0]?.message ?? frase("desconocido") };
  const { nombre, usuario, contrasena } = validado.data;

  const admin = supabaseAdmin();
  const { data: existente } = await admin.from("profiles").select("id").eq("usuario", usuario).maybeSingle();
  if (existente) return { ok: false, error: frase("usuario_existe") };

  const { data, error } = await admin.auth.admin.createUser({
    email: mailDeIngreso(usuario),
    password: contrasena,
    email_confirm: true,
    user_metadata: { nombre },
    // Hasta la entrega, todo usuario creado es de prueba (se borra con limpiar-datos-prueba.sql).
    app_metadata: { rol: "empleado", ...(process.env.USUARIOS_DE_PRUEBA === "1" ? { prueba: true } : {}) },
  });
  if (error || !data.user) return { ok: false, error: frase(codigoDeError(error)) };

  const { error: errorPerfil } = await admin
    .from("profiles")
    .insert({ id: data.user.id, nombre, usuario, rol: "empleado" });
  if (errorPerfil) {
    // Sin perfil no puede entrar: se deshace el usuario para no dejarlo a medias.
    await admin.auth.admin.deleteUser(data.user.id);
    return { ok: false, error: frase(codigoDeError(errorPerfil)) };
  }

  revalidatePath("/configuracion/usuarios");
  return { ok: true };
}

/** Le pone una contraseña nueva a un empleado. Nunca se manda un mail (§8.10). */
export async function cambiarContrasena(datos: { id: string; contrasena: string }): Promise<Resultado> {
  if (!(await exigirDuenio())) return { ok: false, error: frase("sin_permiso") };
  const validado = esquemaCambioContrasena.safeParse(datos);
  if (!validado.success) return { ok: false, error: validado.error.issues[0]?.message ?? frase("desconocido") };
  if (!(await esEmpleado(validado.data.id))) return { ok: false, error: frase("sin_permiso") };

  const { error } = await supabaseAdmin().auth.admin.updateUserById(validado.data.id, {
    password: validado.data.contrasena,
  });
  if (error) return { ok: false, error: frase(codigoDeError(error)) };
  return { ok: true };
}

const esquemaActivo = z.object({ id: z.uuid(), activo: z.boolean() });

/**
 * Desactivar: `profiles.activo = false` (la RLS le corta los datos en el acto) y bloqueo en Auth
 * (no puede volver a entrar ni renovar la sesión). Sus movimientos y pagos quedan en el historial.
 */
export async function cambiarActivo(datos: { id: string; activo: boolean }): Promise<Resultado> {
  if (!(await exigirDuenio())) return { ok: false, error: frase("sin_permiso") };
  const validado = esquemaActivo.safeParse(datos);
  if (!validado.success) return { ok: false, error: frase("desconocido") };
  const { id, activo } = validado.data;
  if (!(await esEmpleado(id))) return { ok: false, error: frase("sin_permiso") };

  const admin = supabaseAdmin();
  const { error } = await admin.from("profiles").update({ activo }).eq("id", id);
  if (error) return { ok: false, error: frase(codigoDeError(error)) };
  const { error: errorAuth } = await admin.auth.admin.updateUserById(id, {
    ban_duration: activo ? "none" : BLOQUEO_PERMANENTE,
  });
  if (errorAuth) {
    await admin.from("profiles").update({ activo: !activo }).eq("id", id);
    return { ok: false, error: frase(codigoDeError(errorAuth)) };
  }

  revalidatePath("/configuracion/usuarios");
  return { ok: true };
}
