import { NextResponse, type NextRequest } from "next/server";
import { asegurarPdf, bytesPdf, remitoPorToken } from "@/lib/remitos-servidor";

/**
 * Link público del remito (§7): valida el token del lado servidor y devuelve solo ese PDF.
 * Nada más del sistema queda expuesto.
 */
export async function GET(request: NextRequest, { params }: RouteContext<"/r/[token]">) {
  const { token } = await params;
  const datos = await remitoPorToken(token);
  const noEncontrado = () =>
    new NextResponse("Este remito no existe o el link está mal copiado.", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" },
    });
  if (!datos) return noEncontrado();
  const ruta = await asegurarPdf(datos, request.nextUrl.origin);
  const bytes = await bytesPdf(ruta);
  if (!bytes) return noEncontrado();
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="remito-${String(datos.numero).padStart(6, "0")}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
      "Referrer-Policy": "no-referrer",
    },
  });
}
