import type { Metadata } from "next";
import { SearchX } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = { title: "No encontramos esta pantalla" };

/** Página que no existe (link viejo o mal copiado): en castellano y con salida al inicio (QA de entrega §4.4). */
export default function NoEncontrada() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[30rem] flex-col justify-center gap-5 px-5 py-10">
      <span className="flex size-16 items-center justify-center rounded-full bg-hover text-tinta-media">
        <SearchX aria-hidden className="size-8" strokeWidth={2.2} />
      </span>
      <h1 className="text-display">No encontramos esta pantalla.</h1>
      <p className="text-cuerpo-l text-tinta-media">El link puede estar mal copiado o ser viejo. Volvé al inicio y buscalo desde ahí.</p>
      <ButtonLink href="/" tamanio="L" ancho>
        Volver al inicio
      </ButtonLink>
    </main>
  );
}
