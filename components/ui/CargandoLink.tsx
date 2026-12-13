"use client";

import { useLinkStatus } from "next/link";
import { LoaderCircle } from "lucide-react";

/**
 * Va adentro de un `<Link>`: mientras carga la pantalla nueva muestra una ruedita,
 * así no dan ganas de tocar dos veces (pestañas que tardan un par de segundos).
 */
export function CargandoLink() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <>
      <LoaderCircle aria-hidden className="size-5 shrink-0 animate-spin motion-reduce:animate-none" />
      <span className="sr-only">Cargando</span>
    </>
  );
}
