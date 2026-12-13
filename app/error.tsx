"use client";

import { PantallaError } from "@/components/layout/PantallaError";

/** Error en cualquier pantalla fuera del menú (entrada, flujos): nunca la pantalla de Next en inglés. */
export default function ErrorRaiz({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main id="contenido">
      <PantallaError error={error} reintentar={retry} origen="app/error" pantallaCompleta />
    </main>
  );
}
