import { NextResponse } from "next/server";
import { z } from "zod";
import { generarPdfEtiquetas } from "@/lib/etiqueta-pdf";
import { supabaseServidor } from "@/lib/supabase/servidor";

const esquemaIds = z.array(z.guid()).min(1).max(200);

/** "Imprimir N etiquetas" después de dar de alta una tanda: un PDF con una etiqueta por página. Solo el dueño. */
export async function GET(request: Request) {
  const ids = esquemaIds.safeParse((new URL(request.url).searchParams.get("ids") ?? "").split(",").filter(Boolean));
  if (!ids.success) return new NextResponse("No encontramos esos tubos.", { status: 404 });
  const supabase = await supabaseServidor();
  const { data: esDuenio } = await supabase.rpc("es_duenio");
  if (!esDuenio) return new NextResponse("No tenés permiso para hacer esto.", { status: 403 });
  const [{ data: tubos }, { data: negocio }] = await Promise.all([
    supabase.from("tubos").select("id, codigo, capacidad, tipos_gas(nombre)").in("id", ids.data),
    supabase.from("negocio_config").select("nombre").maybeSingle(),
  ]);
  if (!tubos || tubos.length === 0) return new NextResponse("No encontramos esos tubos.", { status: 404 });
  // En el orden en que se dieron de alta.
  const orden = new Map(ids.data.map((id, i) => [id, i]));
  tubos.sort((a, b) => (orden.get(a.id) ?? 0) - (orden.get(b.id) ?? 0));
  const pdf = await generarPdfEtiquetas(
    tubos.map((t) => ({ codigo: t.codigo, gas: t.tipos_gas?.nombre ?? "", capacidad: t.capacidad, negocio: negocio?.nombre ?? "Welding Pilar" })),
  );
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="etiquetas-${tubos.length}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
