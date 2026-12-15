"use client";

import { useId, type ComponentProps } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

type SelectorProps = Omit<ComponentProps<"select">, "className"> & {
  etiqueta: string;
  opciones: { valor: string; texto: string }[];
  className?: string;
};

/** Lista desplegable del mismo alto y borde que Campo (§5.4). Nativa: en el celu abre la rueda del sistema. */
export function Selector({ etiqueta, opciones, className, id, ...resto }: SelectorProps) {
  const idAuto = useId();
  const idCampo = id ?? idAuto;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={idCampo} className="text-cuerpo font-bold">
        {etiqueta}
      </label>
      <div className="relative">
        <select
          id={idCampo}
          className="h-14 w-full min-w-0 appearance-none rounded-boton-m border-[1.5px] border-borde-campo bg-tarjeta shadow-tarjeta focus:border-marca pr-12 pl-4 text-cuerpo-l text-tinta"
          {...resto}
        >
          {opciones.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.texto}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2" />
      </div>
    </div>
  );
}
