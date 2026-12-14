import "server-only";
import type { supabaseServidor } from "./supabase/servidor";
import type { Tanda } from "./tandas";

type Cliente = Awaited<ReturnType<typeof supabaseServidor>>;

/** Tandas con sus tubos (dueño). */
export async function leerTandas(supabase: Cliente, filtro: { id?: string; abiertas?: boolean }): Promise<Tanda[]> {
  let consulta = supabase
    .from("tandas")
    .select("id, tipo, destino, salida, vuelta_estimada, cerrada, estado, tanda_items(tubo_id, volvio_en, tubos(codigo, tipos_gas(nombre)))")
    .order("salida", { ascending: false })
    .order("created_at", { ascending: false });
  if (filtro.id) consulta = consulta.eq("id", filtro.id);
  if (filtro.abiertas !== undefined) consulta = consulta.eq("cerrada", !filtro.abiertas);
  const { data, error } = await consulta.limit(filtro.abiertas === false ? 5 : 100);
  if (error) throw error;
  return (data ?? []).map((t) => ({
    id: t.id,
    tipo: t.tipo,
    destino: t.destino,
    salida: t.salida,
    vueltaEstimada: t.vuelta_estimada,
    cerrada: t.cerrada,
    estado: t.estado,
    items: t.tanda_items
      .map((i) => ({ tuboId: i.tubo_id, codigo: i.tubos?.codigo ?? "", gas: i.tubos?.tipos_gas?.nombre ?? "", volvio: i.volvio_en !== null }))
      .sort((a, b) => a.codigo.localeCompare(b.codigo)),
  }));
}
