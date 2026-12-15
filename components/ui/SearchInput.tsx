"use client";

import { useEffect, useRef, type ComponentProps } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/cn";

type SearchInputProps = Omit<ComponentProps<"input">, "type"> & {
  /** Texto accesible si no hay un `<label>` visible. */
  etiqueta: string;
};

/** Buscador de 56 px con ícono a la izquierda (§5.4). */
export function SearchInput({ etiqueta, className, ...resto }: SearchInputProps) {
  const ref = useRef<HTMLInputElement>(null);
  // iPhone (15/12): si se escribe antes de que la página termine de cargar, el texto queda en la caja pero
  // la lista no se entera. Al terminar de cargar se avisa lo que ya estaba escrito.
  useEffect(() => {
    const caja = ref.current;
    if (!caja || !resto.onChange || caja.value === String(resto.value ?? "")) return;
    const escrito = caja.value;
    caja.value = "";
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(caja, escrito);
    caja.dispatchEvent(new Event("input", { bubbles: true }));
    // Solo al montar: lo que se escriba después llega por onChange.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className={cn("relative", className)}>
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-4 size-6 -translate-y-1/2 text-tinta-suave"
        strokeWidth={2.2}
      />
      <input
        type="search"
        aria-label={etiqueta}
        autoComplete="off"
        className={cn(
          "h-14 w-full rounded-boton-m border-[1.5px] border-borde-campo bg-tarjeta shadow-tarjeta focus:border-marca pr-4 pl-13",
          "text-cuerpo-l text-tinta placeholder:text-tinta-suave",
        )}
        {...resto}
        ref={ref}
      />
    </div>
  );
}
