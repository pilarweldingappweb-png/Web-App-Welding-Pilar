import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Keep-alive (§13): el plan gratis de Supabase pausa la base después de 7 días sin uso.
 * El cron diario de Vercel (vercel.json) llama acá con `Authorization: Bearer CRON_SECRET`.
 */
export async function GET(request: NextRequest) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || request.headers.get("authorization") !== `Bearer ${secreto}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const { error } = await supabaseAdmin().from("negocio_config").select("id").eq("id", 1).maybeSingle();
  if (error) return NextResponse.json({ ok: false }, { status: 503 });
  return NextResponse.json({ ok: true, hora: new Date().toISOString() });
}
