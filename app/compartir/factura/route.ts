import { NextResponse } from "next/server";
import { PANTALLA_COMPARTIDA } from "@/lib/compartidos";

/**
 * Respaldo de "Compartir hacia la app": normalmente el service worker atiende este POST y guarda
 * los archivos en el celu. Si el service worker todavía no está activo, el archivo llega acá:
 * no se guarda en el servidor (no hay sesión que lo respalde) y se pide compartirlo de nuevo.
 */
export function POST(request: Request) {
  return NextResponse.redirect(new URL(`${PANTALLA_COMPARTIDA}?sin_archivo=1`, request.url), 303);
}

export function GET(request: Request) {
  return NextResponse.redirect(new URL(PANTALLA_COMPARTIDA, request.url), 303);
}
