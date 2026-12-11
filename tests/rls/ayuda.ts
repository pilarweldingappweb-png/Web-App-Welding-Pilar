import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/tipos";

export type Cliente = SupabaseClient<Database>;

const DOMINIO = "usuarios.weldingpilar.com.ar";

function variable(nombre: string): string {
  const v = process.env[nombre];
  if (!v) throw new Error(`Falta ${nombre} en .env.local`);
  return v;
}

const URL = () => variable("NEXT_PUBLIC_SUPABASE_URL");
const ANON = () => variable("NEXT_PUBLIC_SUPABASE_ANON_KEY");

const opciones = { auth: { persistSession: false, autoRefreshToken: false } } as const;

export function clienteAnonimo(): Cliente {
  return createClient<Database>(URL(), ANON(), opciones);
}

/** Service role: solo para preparar y limpiar datos de prueba. */
export function clienteAdmin(): Cliente {
  return createClient<Database>(URL(), variable("SUPABASE_SERVICE_ROLE_KEY"), opciones);
}

export async function clienteComo(rol: "duenio" | "empleado"): Promise<Cliente> {
  const cliente = createClient<Database>(URL(), ANON(), opciones);
  const usuario = rol === "duenio" ? "duenio-prueba" : "empleado-prueba";
  const contrasena = variable(rol === "duenio" ? "PRUEBA_CONTRASENA_DUENIO" : "PRUEBA_CONTRASENA_EMPLEADO");
  const { error } = await cliente.auth.signInWithPassword({ email: `${usuario}@${DOMINIO}`, password: contrasena });
  if (error) throw new Error(`No pudo entrar ${usuario}: ${error.message}. ¿Corriste scripts/usuarios-prueba.ts?`);
  return cliente;
}

export const IDS = {
  gasOxigeno: "00000000-0000-4000-a000-000000000005",
  glo: "00000000-0000-4000-b000-000000000001",
  tuboPhVencida: "00000000-0000-4000-c000-000000000009",
} as const;
