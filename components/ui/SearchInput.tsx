import type { ComponentProps } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/cn";

type SearchInputProps = Omit<ComponentProps<"input">, "type"> & {
  /** Texto accesible si no hay un `<label>` visible. */
  etiqueta: string;
};

/** Buscador de 56 px con ícono a la izquierda (§5.4). */
export function SearchInput({ etiqueta, className, ...resto }: SearchInputProps) {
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
          "h-14 w-full rounded-boton-m border-[1.5px] border-tinta bg-tarjeta pr-4 pl-13",
          "text-cuerpo-l text-tinta placeholder:text-tinta-suave",
        )}
        {...resto}
      />
    </div>
  );
}
