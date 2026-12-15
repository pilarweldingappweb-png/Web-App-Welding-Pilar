import { NextResponse } from "next/server";

/**
 * Versión publicada (el commit que armó Vercel). La app la compara con la suya para saber si quedó vieja
 * antes de recargarse sola (lib/version-vieja.ts). Sin datos: solo el identificador.
 */
export async function GET() {
  return NextResponse.json(
    { version: process.env.VERCEL_GIT_COMMIT_SHA ?? "local" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
