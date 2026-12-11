import { NextResponse, type NextRequest } from "next/server";
import { esquemaCobro, leerMes, textoMes } from "@/lib/cobro";
import { generarExcelCobro } from "@/lib/cobro-excel";
import { supabaseServidor } from "@/lib/supabase/servidor";

/** "Bajar a Excel" (§8.9): `cobro-AAAA-MM.xlsx`. Solo el dueño (cobro_mes lo valida). */
export async function GET(request: NextRequest) {
  const mes = leerMes(request.nextUrl.searchParams.get("mes"));
  if (!mes) return new NextResponse("Elegí un mes válido.", { status: 400 });
  const supabase = await supabaseServidor();
  const { data, error } = await supabase.rpc("cobro_mes", { p_anio: mes.anio, p_mes: mes.mes });
  if (error) return new NextResponse("No tenés permiso para hacer esto.", { status: 403 });
  const archivo = await generarExcelCobro(esquemaCobro.parse(data));
  return new NextResponse(Buffer.from(archivo), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="cobro-${textoMes(mes)}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
