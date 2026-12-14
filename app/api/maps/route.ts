import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { coordenadasDeMaps, esLinkCortoDeMaps } from "@/lib/importar-clientes";
import { sesionActual } from "@/lib/supabase/servidor";

const HOSTS = /^(maps\.app\.goo\.gl|goo\.gl|(www\.)?google\.[a-z.]+|maps\.google\.[a-z.]+|consent\.google\.com)$/i;

/**
 * Ubicación de un link corto de Google Maps (maps.app.goo.gl/…): el navegador no puede seguir la redirección
 * por su cuenta, el servidor sí (QA 14/12). Solo con sesión iniciada y solo hacia dominios de Google.
 */
export async function GET(request: NextRequest) {
  if (!(await sesionActual())) return new NextResponse("Entrá de nuevo.", { status: 401 });
  const link = z.url().max(500).safeParse(request.nextUrl.searchParams.get("link"));
  if (!link.success || !esLinkCortoDeMaps(link.data)) return NextResponse.json({ ubicacion: null }, { status: 400 });
  let actual = link.data;
  try {
    for (let i = 0; i < 5; i++) {
      const u = new URL(actual);
      if (u.protocol !== "https:" || !HOSTS.test(u.hostname)) break;
      const directa = coordenadasDeMaps(actual);
      if (directa) return NextResponse.json({ ubicacion: directa });
      // "consent.google.com/?continue=<link largo>": el link de verdad va en el parámetro.
      const sigue = u.searchParams.get("continue");
      if (u.hostname.startsWith("consent.") && sigue) {
        actual = sigue;
        continue;
      }
      const r = await fetch(actual, { redirect: "manual", signal: AbortSignal.timeout(5000), headers: { "User-Agent": "Mozilla/5.0" } });
      const destino = r.headers.get("location");
      if (!destino) {
        const html = (await r.text()).slice(0, 200_000);
        const enPagina = coordenadasDeMaps(html.match(/https:\/\/www\.google\.[^"'\s]*\/maps[^"'\s]*/)?.[0] ?? "");
        return NextResponse.json({ ubicacion: enPagina });
      }
      actual = new URL(destino, actual).toString();
    }
    return NextResponse.json({ ubicacion: coordenadasDeMaps(actual) });
  } catch {
    return NextResponse.json({ ubicacion: null });
  }
}
