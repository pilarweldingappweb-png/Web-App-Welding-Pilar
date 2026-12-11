import { NextResponse, type NextRequest } from "next/server";
import { supabaseServidor } from "@/lib/supabase/servidor";

/** Link del mail de recuperación (§8.10): abre la sesión y lleva a poner la contraseña nueva. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await supabaseServidor();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/restablecer", request.url));
  }
  return NextResponse.redirect(new URL("/recuperar?vencido=1", request.url));
}
