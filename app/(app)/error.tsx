"use client";

import { PantallaError } from "@/components/layout/PantallaError";

/** Error dentro de la app: el menú queda y la pantalla muestra el aviso en castellano. */
export default function ErrorApp({ error, retry }: { error: unknown; retry: () => void }) {
  return <PantallaError error={error} reintentar={retry} origen="(app)/error" />;
}
