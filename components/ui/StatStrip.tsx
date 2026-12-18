import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ItemStat = { cifra: ReactNode; etiqueta: string; href?: string; aviso?: ReactNode };

/**
 * Fila compacta de 4–5 números tocables (cifra 24 px + etiqueta 14 px) en una tarjeta con divisores.
 * Debajo de 360 px, grilla de 3 columnas. Reemplaza los StatTile de "Tus tubos" en el celu (Taller claro).
 */
export function StatStrip({ items, etiqueta, className }: { items: ItemStat[]; etiqueta: string; className?: string }) {
  return (
    <ul
      aria-label={etiqueta}
      className={cn(
        "grid overflow-hidden rounded-tarjeta border border-divisor bg-tarjeta",
        "grid-cols-3 min-[22.5rem]:grid-flow-col min-[22.5rem]:auto-cols-fr min-[22.5rem]:grid-cols-none",
        "[&>li]:border-divisor [&>li]:border-r [&>li]:border-b min-[22.5rem]:[&>li]:border-b-0 [&>li:last-child]:border-r-0",
        className,
      )}
    >
      {items.map((it) => {
        const dentro = (
          <>
            <span className="flex items-baseline justify-center gap-1">
              <span className="cifra text-cifra">{it.cifra}</span>
              {it.aviso}
            </span>
            <span className="block text-minimo leading-tight text-tinta-suave">{it.etiqueta}</span>
          </>
        );
        const clase = "flex min-h-18 min-w-0 flex-col items-center justify-center gap-1 px-1 py-2.5 text-center";
        return (
          <li key={it.etiqueta} className="min-w-0">
            {it.href ? (
              <Link href={it.href} className={cn(clase, "hover:bg-hover active:bg-hover")}>
                {dentro}
              </Link>
            ) : (
              <div className={clase}>{dentro}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
