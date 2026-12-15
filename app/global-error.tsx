"use client";

import { PantallaError } from "@/components/layout/PantallaError";
import { fuenteUi } from "@/lib/fuentes";
import "./globals.css";

/** Error en el layout raíz: reemplaza todo el documento, así que trae su propio html, estilos y fuente. */
export default function ErrorGlobal({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="es-AR" dir="ltr" className={`${fuenteUi.variable} antialiased`}>
      <body>
        <title>Algo no anduvo · Welding Pilar</title>
        <main id="contenido">
          <PantallaError error={error} reintentar={retry} origen="global-error" pantallaCompleta />
        </main>
      </body>
    </html>
  );
}
