import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/tipos";

/**
 * Chequeo de integridad de tubos (QA 14/12): la misma regla que `supabase/chequeo-integridad.sql`.
 *  1. Ningún tubo "en prueba" o "en recarga" sin una tanda abierta de ese tipo que lo tenga sin volver.
 *  2. Ningún tubo cuyo estado no coincida con su último movimiento (alta y ajuste valen para cualquiera).
 *  3. Ningún tubo sin movimientos.
 * Devuelve la lista de problemas: tiene que estar vacía.
 */

type Estado = Database["public"]["Enums"]["estado_tubo"];
type Tipo = Database["public"]["Enums"]["tipo_movimiento"];

const ESPERADO: Partial<Record<Tipo, Estado[]>> = {
  entrega: ["cliente"],
  retiro: ["camion", "galpon_vacio"],
  carga_camion: ["camion"],
  descarga_camion: ["galpon_lleno", "galpon_vacio"],
  envio_recarga: ["recarga"],
  vuelta_recarga: ["galpon_lleno"],
  envio_prueba: ["prueba"],
  vuelta_prueba: ["galpon_vacio"],
  baja: ["baja"],
};

async function todo<T>(pedir: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const filas: T[] = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await pedir(desde, desde + 999);
    if (error) throw new Error(error.message);
    filas.push(...(data ?? []));
    if (!data || data.length < 1000) return filas;
  }
}

export async function problemasDeIntegridad(admin: SupabaseClient<Database>): Promise<string[]> {
  const tubos = await todo((a, b) => admin.from("tubos").select("id, codigo, estado").order("id").range(a, b));
  const movs = await todo((a, b) =>
    admin.from("movimientos").select("tubo_id, tipo, ocurrido_en, created_at").order("tubo_id").order("ocurrido_en").order("created_at").range(a, b),
  );
  const abiertos = await todo((a, b) =>
    admin.from("tanda_items").select("tubo_id, tandas!inner(tipo, estado)").is("volvio_en", null).neq("tandas.estado", "volvio").order("id").range(a, b),
  );

  const ultimo = new Map<string, Tipo>();
  for (const m of movs) ultimo.set(m.tubo_id, m.tipo); // vienen ordenados: queda el último
  const enTanda = new Set(abiertos.map((i) => `${i.tubo_id}|${i.tandas.tipo}`));

  const problemas: string[] = [];
  for (const t of tubos) {
    if ((t.estado === "prueba" || t.estado === "recarga") && !enTanda.has(`${t.id}|${t.estado}`)) {
      problemas.push(`${t.codigo}: está en ${t.estado} pero no está en ninguna tanda abierta`);
    }
    const u = ultimo.get(t.id);
    if (!u) problemas.push(`${t.codigo}: no tiene ningún movimiento`);
    else if (ESPERADO[u] && !ESPERADO[u]!.includes(t.estado)) problemas.push(`${t.codigo}: está en ${t.estado} y su último movimiento es ${u}`);
  }
  return problemas;
}
