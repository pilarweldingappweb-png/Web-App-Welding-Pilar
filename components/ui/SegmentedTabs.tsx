"use client";

import { useId, useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

export type Opcion<T extends string> = { valor: T; texto: string };

type SegmentedTabsProps<T extends string> = {
  opciones: ReadonlyArray<Opcion<T>>;
  valor: T;
  onCambio: (valor: T) => void;
  etiqueta: string;
  className?: string;
};

/** Pestañas segmentadas (§5.4). Flechas izquierda/derecha para moverse con teclado. */
export function SegmentedTabs<T extends string>({
  opciones,
  valor,
  onCambio,
  etiqueta,
  className,
}: SegmentedTabsProps<T>) {
  const id = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function alTeclear(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const siguiente = (i + delta + opciones.length) % opciones.length;
    const opcion = opciones[siguiente];
    if (!opcion) return;
    onCambio(opcion.valor);
    refs.current[siguiente]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={etiqueta}
      className={cn("flex flex-wrap gap-1 rounded-boton-l bg-hover p-1", className)}
    >
      {opciones.map((opcion, i) => {
        const activa = opcion.valor === valor;
        return (
          <button
            key={opcion.valor}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={`${id}-${opcion.valor}`}
            type="button"
            role="tab"
            aria-selected={activa}
            tabIndex={activa ? 0 : -1}
            onClick={() => onCambio(opcion.valor)}
            onKeyDown={(e) => alTeclear(e, i)}
            className={cn(
              "min-h-12 flex-1 basis-32 rounded-boton-m px-3 py-2 text-boton-m font-bold",
              activa ? "bg-tinta text-tarjeta" : "text-tinta hover:bg-tarjeta",
            )}
          >
            {opcion.texto}
          </button>
        );
      })}
    </div>
  );
}
