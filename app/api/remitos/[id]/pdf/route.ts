import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { asegurarPdf, datosRemito } from "@/lib/remitos-servidor";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServidor } from "@/lib/supabase/servidor";

const esquemaId = z.uuid();

/** Verifica con la sesión del usuario (misma regla que la RLS de remitos) y devuelve los datos. */
async function remitoPermitido(id: string) {
  if (!esquemaId.safeParse(id).success) return null;
  const supabase = await supabaseServidor();
  const { error } = await supabase.rpc("detalle_remito", { p_remito: id });
  if (error) return null;
  return datosRemito(id);
}

/** Genera el PDF del remito (después de cerrar la visita) y lo guarda en Storage. */
export async function POST(request: NextRequest, { params }: RouteContext<"/api/remitos/[id]/pdf">) {
  const { id } = await params;
  const datos = await remitoPermitido(id);
  if (!datos) return NextResponse.json({ error: "sin_permiso" }, { status: 403 });
  const ruta = await asegurarPdf(datos, request.nextUrl.origin);
  return NextResponse.json({ ok: true, ruta });
}

/** "Ver PDF": redirige a un link firmado de 5 minutos. */
export async function GET(request: NextRequest, { params }: RouteContext<"/api/remitos/[id]/pdf">) {
  const { id } = await params;
  const datos = await remitoPermitido(id);
  if (!datos) return new NextResponse("No encontramos ese remito.", { status: 404 });
  const ruta = await asegurarPdf(datos, request.nextUrl.origin);
  const { data, error } = await supabaseAdmin().storage.from("remitos").createSignedUrl(ruta, 300);
  if (error || !data) return new NextResponse("No pudimos abrir el PDF. Probá de nuevo.", { status: 500 });
  return NextResponse.redirect(data.signedUrl, 303);
}
