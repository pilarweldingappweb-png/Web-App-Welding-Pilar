import "server-only";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import type { FilaCliente } from "./ListaClientes";

/** Clientes para la lista: el dueño con cantidad de tubos y condición; el empleado, la vista simple. */
export async function leerClientes(): Promise<{ filas: FilaCliente[]; esDuenio: boolean } | null> {
  const sesion = await sesionActual();
  if (!sesion) return null;
  const supabase = await supabaseServidor();
  const esDuenio = sesion.rol === "duenio";
  if (esDuenio) {
    const [{ data: clientes, error }, { data: tubos }] = await Promise.all([
      supabase.from("clientes").select("id, nombre, direccion, paga_alquiler, telefono_e164").eq("activo", true).order("nombre"),
      supabase.from("tubos").select("cliente_id").eq("estado", "cliente"),
    ]);
    if (error) throw error;
    const cuenta = new Map<string, number>();
    for (const t of tubos ?? []) if (t.cliente_id) cuenta.set(t.cliente_id, (cuenta.get(t.cliente_id) ?? 0) + 1);
    return {
      esDuenio,
      filas: (clientes ?? []).map((c) => ({ id: c.id, nombre: c.nombre, direccion: c.direccion, tubos: cuenta.get(c.id) ?? 0, pagaAlquiler: c.paga_alquiler })),
    };
  }
  const { data, error } = await supabase.from("v_cliente_publico").select("id, nombre, direccion, tubos").order("nombre");
  if (error) throw error;
  return {
    esDuenio,
    filas: (data ?? []).flatMap((c) => (c.id && c.nombre ? [{ id: c.id, nombre: c.nombre, direccion: c.direccion, tubos: c.tubos?.length ?? 0, pagaAlquiler: null }] : [])),
  };
}
