import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type TimelineItem = {
  id: string;
  titulo: ReactNode;
  detalle?: ReactNode;
  /** Acción opcional debajo del detalle ("Ver en el mapa"). */
  accion?: ReactNode;
};

/** Historial vertical, el más nuevo arriba (§5.4). El primero va resaltado. */
export function Timeline({
  items,
  className,
  continuacion = false,
}: {
  items: TimelineItem[];
  className?: string;
  /** La parte plegada de un historial largo: ninguno va resaltado como el actual. */
  continuacion?: boolean;
}) {
  return (
    <ol className={cn("flex flex-col", className)}>
      {items.map((item, i) => {
        const ultimo = i === items.length - 1;
        const actual = i === 0 && !continuacion;
        return (
          <li key={item.id} className="relative flex gap-3.5 pb-5 last:pb-0">
            {!ultimo && (
              <span aria-hidden className="absolute top-7 bottom-0 left-[0.8125rem] w-0.5 bg-borde" />
            )}
            <span
              aria-hidden
              className={cn(
                "relative mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-tinta bg-tarjeta",
              )}
            >
              {actual && <span className="size-3.5 rounded-full bg-accion" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-cuerpo font-bold">{item.titulo}</p>
              {item.detalle && <p className="text-secundario text-tinta-suave">{item.detalle}</p>}
              {item.accion && <div className="mt-0.5">{item.accion}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
