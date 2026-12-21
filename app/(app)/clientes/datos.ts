import "server-only";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import type { FilaCliente } from "./lista";

/**
 * Clientes para la lista: el dueño con tubos, condición, saldo, datos que faltan y último movimiento;
 * el empleado, la vista simple (sin plata ni movimientos: la base no se los muestra).
 */
export async function leerClientes(): Promise<{ filas: FilaCliente[]; esDuenio: boolean } | null> {
  const sesion = await sesionActual();
  if (!sesion) return null;
  const supabase = await supabaseServidor();
  const esDuenio = sesion.rol === "duenio";
  if (esDuenio) {
    const hace30 = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const [{ data: clientes, error }, { data: tubos }, { data: saldos }, { data: movs }] = await Promise.all([
      supabase.from("clientes").select("id, nombre, direccion, paga_alquiler, telefono_e164, cuit, razon_social, lat, lng").eq("activo", true).order("nombre"),
      supabase.from("tubos").select("cliente_id").eq("estado", "cliente"),
      supabase.from("v_cliente_saldo").select("cliente_id, saldo, facturado, dias_atraso"),
      supabase.from("movimientos").select("cliente_id, ocurrido_en").gte("ocurrido_en", hace30).not("cliente_id", "is", null).order("ocurrido_en", { ascending: false }).limit(1000),
    ]);
    if (error) throw error;
    const cuenta = new Map<string, number>();
    for (const t of tubos ?? []) if (t.cliente_id) cuenta.set(t.cliente_id, (cuenta.get(t.cliente_id) ?? 0) + 1);
    const cuentas = new Map((saldos ?? []).flatMap((s) => (s.cliente_id ? [[s.cliente_id, s] as const] : [])));
    const ultimo = new Map<string, string>();
    for (const m of movs ?? []) {
      if (!m.cliente_id || !m.ocurrido_en) continue;
      const previo = ultimo.get(m.cliente_id);
      if (!previo || m.ocurrido_en > previo) ultimo.set(m.cliente_id, m.ocurrido_en);
    }
    return {
      esDuenio,
      filas: (clientes ?? []).map((c) => ({
        id: c.id,
        nombre: c.nombre,
        direccion: c.direccion,
        tubos: cuenta.get(c.id) ?? 0,
        pagaAlquiler: c.paga_alquiler,
        cuit: c.cuit,
        razonSocial: c.razon_social,
        saldo: Math.max(0, Number(cuentas.get(c.id)?.saldo ?? 0)),
        facturado: Number(cuentas.get(c.id)?.facturado ?? 0),
        atraso: cuentas.get(c.id)?.dias_atraso ?? null,
        faltaTelefono: !c.telefono_e164,
        faltaUbicacion: c.lat == null || c.lng == null,
        ultimoMovimiento: ultimo.get(c.id) ?? null,
      })),
    };
  }
  const { data, error } = await supabase.from("v_cliente_publico").select("id, nombre, direccion, tubos").order("nombre");
  if (error) throw error;
  return {
    esDuenio,
    filas: (data ?? []).flatMap((c) =>
      c.id && c.nombre
        ? [
            {
              id: c.id,
              nombre: c.nombre,
              direccion: c.direccion,
              tubos: c.tubos?.length ?? 0,
              pagaAlquiler: null,
              cuit: null,
              razonSocial: null,
              saldo: 0,
              faltaTelefono: false,
              faltaUbicacion: false,
              ultimoMovimiento: null,
            },
          ]
        : [],
    ),
  };
}
