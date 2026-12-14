import { supabaseServidor } from "@/lib/supabase/servidor";

/** Lo que muestran la lista de Configuración y cada sección (QA 14/12: una pantalla por sección). */
export async function datosConfig() {
  const supabase = await supabaseServidor();
  const [{ data: cfg, error }, { data: tarifas }, { data: gases }] = await Promise.all([
    supabase.from("negocio_config").select("*").eq("id", 1).single(),
    supabase.from("tarifas").select("id, concepto, precio, vigente_desde").is("gas_id", null).is("capacidad", null).order("vigente_desde", { ascending: false }),
    supabase.from("tipos_gas").select("id, nombre, activo").order("nombre"),
  ]);
  if (error) throw error;
  const logoUrl = cfg.logo_path ? supabase.storage.from("logos").getPublicUrl(cfg.logo_path).data.publicUrl : null;
  const precios = (tarifas ?? []).map((t) => ({ id: t.id, concepto: t.concepto as "alquiler_mes" | "acarreo", precio: Number(t.precio), desde: t.vigente_desde }));
  return { cfg, precios, gases: gases ?? [], logoUrl };
}

export const SECCIONES = {
  negocio: "Tu negocio",
  precios: "Precios",
  alquiler: "Alquiler",
  gases: "Tipos de gas",
  avisos: "Avisos",
} as const;
export type ClaveSeccion = keyof typeof SECCIONES;
export const esSeccion = (s: string): s is ClaveSeccion => s in SECCIONES;
