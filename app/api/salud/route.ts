import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Keep-alive (§13): el plan gratis de Supabase pausa la base después de 7 días sin uso.
 * De paso borra los avisos vistos de más de 90 días.
 * El cron diario de Vercel (vercel.json) llama acá con `Authorization: Bearer CRON_SECRET`.
 */
export async function GET(request: NextRequest) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || request.headers.get("authorization") !== `Bearer ${secreto}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const admin = supabaseAdmin();
  const { error } = await admin.from("negocio_config").select("id").eq("id", 1).maybeSingle();
  if (error) return NextResponse.json({ ok: false }, { status: 503 });
  // Limpieza: los avisos vistos hace más de 90 días (uno que sigue activo renueva la fecha cada vez que se mira).
  const hace90 = new Date(Date.now() - 90 * 86_400_000).toISOString();
  await admin.from("avisos_vistos").delete().lt("visto_en", hace90);
  return NextResponse.json({ ok: true, hora: new Date().toISOString() });
}
