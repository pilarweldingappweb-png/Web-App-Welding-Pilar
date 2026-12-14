import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/tipos";

/**
 * Borra tandas que armó un test (QA 14/12). Antes, la limpieza borraba la tanda entera donde había caído
 * un tubo del test: si era una tanda real (la de la QA), se llevaba sus ítems (borrado en cascada) y sus
 * movimientos, y los tubos quedaban "en prueba" sin tanda.
 *
 * Llamar después de borrar los ítems de los tubos del test. Solo borra las que:
 *  - no estaban antes de arrancar el test (`yaEstaban`, la foto de `idsDeTandas()`), y
 *  - quedaron sin ningún tubo.
 * Se compara contra una foto de ids y no contra la hora: el reloj de la compu puede no coincidir con el
 * de la base (el 14/12 estaba 3 minutos adelantado).
 */
export async function borrarTandasDelTest(admin: SupabaseClient<Database>, ids: string[], yaEstaban: ReadonlySet<string>): Promise<void> {
  const nuevas = ids.filter((id) => !yaEstaban.has(id));
  if (!nuevas.length) return;
  const { data } = await admin.from("tandas").select("id, tanda_items(count)").in("id", nuevas);
  const vacias = (data ?? []).filter((t) => (t.tanda_items[0]?.count ?? 0) === 0).map((t) => t.id);
  if (vacias.length) await admin.from("tandas").delete().in("id", vacias);
}

/** Foto de las tandas que hay antes de un test. */
export async function idsDeTandas(admin: SupabaseClient<Database>): Promise<Set<string>> {
  const { data } = await admin.from("tandas").select("id");
  return new Set((data ?? []).map((t) => t.id));
}
