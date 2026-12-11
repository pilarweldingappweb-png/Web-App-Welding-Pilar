import { NextResponse } from "next/server";
import { z } from "zod";
import { generarPdfEtiqueta } from "@/lib/etiqueta-pdf";
import { supabaseServidor } from "@/lib/supabase/servidor";

/** "Imprimir etiqueta nueva" (§9.10): solo el dueño (la RLS de tubos lo filtra). */
export async function GET(_request: Request, { params }: RouteContext<"/api/tubos/[id]/etiqueta">) {
  const { id } = await params;
  if (!z.guid().safeParse(id).success) return new NextResponse("No encontramos ese tubo.", { status: 404 });
  const supabase = await supabaseServidor();
  const { data: esDuenio } = await supabase.rpc("es_duenio");
  if (!esDuenio) return new NextResponse("No tenés permiso para hacer esto.", { status: 403 });
  const [{ data: tubo }, { data: negocio }] = await Promise.all([
    supabase.from("tubos").select("codigo, capacidad, tipos_gas(nombre)").eq("id", id).maybeSingle(),
    supabase.from("negocio_config").select("nombre").maybeSingle(),
  ]);
  if (!tubo) return new NextResponse("No encontramos ese tubo.", { status: 404 });
  const pdf = await generarPdfEtiqueta({
    codigo: tubo.codigo,
    gas: tubo.tipos_gas?.nombre ?? "",
    capacidad: tubo.capacidad,
    negocio: negocio?.nombre ?? "Welding Pilar",
  });
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="etiqueta-${tubo.codigo}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
