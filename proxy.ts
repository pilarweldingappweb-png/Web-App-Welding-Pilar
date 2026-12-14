import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/lib/supabase/tipos";
import { esRutaPublica, esRutaSoloDuenio } from "@/lib/acceso";
import { COOKIE_DESBLOQUEO } from "@/lib/clave";

/**
 * Guardas de §7:
 * - sin sesión → /login
 * - sesión sin clave desbloqueada en este dispositivo → /clave
 * - empleado en una ruta del dueño → /
 * - usuario desactivado → se cierra la sesión y vuelve a /login
 * Cada Server Action vuelve a validar el rol: el proxy no es la única barrera.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  let respuesta = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (lista) => {
          for (const { name, value } of lista) request.cookies.set(name, value);
          respuesta = NextResponse.next({ request });
          for (const { name, value, options } of lista) respuesta.cookies.set(name, value, options);
        },
      },
    },
  );

  // Refresca la sesión (y sus cookies) en cada pedido.
  const { data } = await supabase.auth.getClaims();
  const usuarioId = data?.claims.sub ?? null;

  if (esRutaPublica(pathname)) {
    if (pathname === "/login" && usuarioId) {
      return redirigir(request, respuesta, "/clave");
    }
    return respuesta;
  }

  if (!usuarioId) {
    const destino = new URL("/login", request.url);
    if (pathname !== "/") destino.searchParams.set("volver", pathname + search);
    return redirigir(request, respuesta, destino);
  }

  const { data: perfil, error } = await supabase
    .from("profiles")
    .select("rol, activo")
    .eq("id", usuarioId)
    .maybeSingle();

  // Si la base no contesta no se cierra la sesión por error: la página mostrará el problema.
  if (error) return respuesta;

  if (!perfil || !perfil.activo) {
    await supabase.auth.signOut({ scope: "local" });
    const r = redirigir(request, respuesta, "/login?motivo=desactivado");
    r.cookies.delete(COOKIE_DESBLOQUEO);
    return r;
  }

  const desbloqueado = request.cookies.get(COOKIE_DESBLOQUEO)?.value === usuarioId;
  // La clave y la contraseña nueva (después del mail de recuperación) no piden clave.
  if (pathname === "/clave" || pathname === "/restablecer") return respuesta;
  if (!desbloqueado) {
    const destino = new URL("/clave", request.url);
    if (pathname !== "/") destino.searchParams.set("volver", pathname + search);
    return redirigir(request, respuesta, destino);
  }

  if (perfil.rol !== "duenio" && esRutaSoloDuenio(pathname)) {
    return redirigir(request, respuesta, "/");
  }

  return respuesta;
}

/** Redirige conservando las cookies de sesión que haya refrescado Supabase. */
function redirigir(request: NextRequest, base: NextResponse, destino: string | URL) {
  const r = NextResponse.redirect(typeof destino === "string" ? new URL(destino, request.url) : destino);
  for (const c of base.cookies.getAll()) r.cookies.set(c);
  return r;
}

export const config = {
  matcher: [
    // Todo menos estáticos, imágenes, marca, lectores (zxing, pdf.js), manifest y service worker.
    "/((?!_next/static|_next/image|marca/|zxing/|pdfjs/|favicon|manifest.webmanifest|serwist/|sw.js|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|xml)$).*)",
  ],
};
