import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ItemResumen = { valor: string; titulo: string; monto: ReactNode; bajada?: ReactNode; href: string };

/**
 * 1 a 3 tarjetas resumen que funcionan como pestañas (Cobros). La activa con borde 2 px naranja;
 * la primera ancha arriba y las demás a la mitad debajo (en compu, las tres en una fila).
 */
export function SummaryTabs({ items, activo, etiqueta, className }: { items: ItemResumen[]; activo: string; etiqueta: string; className?: string }) {
  return (
    <nav aria-label={etiqueta} className={cn("grid grid-cols-2 gap-2.5 compu:grid-cols-3", className)}>
      {items.map((it, i) => {
        const sel = it.valor === activo;
        return (
          <Link
            key={it.valor}
            href={it.href}
            replace
            aria-current={sel ? "page" : undefined}
            className={cn(
              "flex min-h-18 min-w-0 rounded-tarjeta bg-tarjeta px-4 py-3 text-left",
              i === 0 ? "col-span-2 flex-row flex-wrap items-center justify-between gap-x-3 compu:col-span-1" : "flex-col justify-center",
              sel ? "border-2 border-accion" : "tarjeta-tocable border border-divisor hover:bg-hover active:bg-hover",
            )}
          >
            <span className="min-w-0">
              <span className={cn("block", i === 0 ? "text-cuerpo font-bold" : "text-secundario text-tinta-media")}>{it.titulo}</span>
              {it.bajada && i === 0 && <span className="block text-secundario text-tinta-suave">{it.bajada}</span>}
            </span>
            <span className={cn("cifra", i === 0 ? "text-monto" : "text-cuerpo-l")}>{it.monto}</span>
          </Link>
        );
      })}
    </nav>
  );
}
