import "server-only";
import { esquemaDatosRemito, generarPdfRemito, type DatosRemito } from "./remito-pdf";
import { supabaseAdmin } from "./supabase/admin";

const TOKEN = /^[A-Za-z0-9_-]{32}$/;

/**
 * Logo del remito (§8.7.4): el que subió el dueño en Configuración o, si no hay, el de la marca
 * (se pide al propio sitio: los archivos de public no viajan con las funciones).
 */
async function logo(origen: string): Promise<Uint8Array> {
  const admin = supabaseAdmin();
  const { data: cfg } = await admin.from("negocio_config").select("logo_path").eq("id", 1).maybeSingle();
  if (cfg?.logo_path) {
    const { data } = await admin.storage.from("logos").download(cfg.logo_path);
    if (data) return new Uint8Array(await data.arrayBuffer());
  }
  const r = await fetch(new URL("/marca/logo-welding-pilar-fondo-claro.png", origen));
  if (!r.ok) throw new Error("No se pudo leer el logo");
  return new Uint8Array(await r.arrayBuffer());
}

export async function datosRemito(remitoId: string): Promise<DatosRemito | null> {
  const { data, error } = await supabaseAdmin().rpc("datos_remito", { p_remito: remitoId });
  if (error || !data) return null;
  const r = esquemaDatosRemito.safeParse(data);
  return r.success ? r.data : null;
}

export async function remitoPorToken(token: string): Promise<DatosRemito | null> {
  if (!TOKEN.test(token)) return null;
  const { data } = await supabaseAdmin().from("remitos").select("id").eq("token", token).maybeSingle();
  return data ? datosRemito(data.id) : null;
}

/**
 * Devuelve la ruta del PDF en Storage, generándolo y guardándolo la primera vez.
 * Usa la service role: llamalo solo después de verificar el acceso.
 */
export async function asegurarPdf(datos: DatosRemito, origen: string): Promise<string> {
  if (datos.pdf_path) return datos.pdf_path;
  const admin = supabaseAdmin();
  let firma: Uint8Array | null = null;
  if (datos.firma_path) {
    const { data } = await admin.storage.from("firmas").download(datos.firma_path);
    if (data) firma = new Uint8Array(await data.arrayBuffer());
  }
  const bytes = await generarPdfRemito(datos, await logo(origen), firma);
  const ruta = `${datos.fecha.slice(0, 4)}/remito-${String(datos.numero).padStart(6, "0")}-${datos.id}.pdf`;
  const { error } = await admin.storage
    .from("remitos")
    .upload(ruta, bytes, { contentType: "application/pdf", upsert: true });
  if (error) throw error;
  await admin.from("remitos").update({ pdf_path: ruta }).eq("id", datos.id);
  return ruta;
}

export async function bytesPdf(ruta: string): Promise<Uint8Array | null> {
  const { data } = await supabaseAdmin().storage.from("remitos").download(ruta);
  return data ? new Uint8Array(await data.arrayBuffer()) : null;
}
