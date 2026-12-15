import { cn } from "@/lib/cn";

/** Bloque de carga. Se arma con la forma real del contenido, nunca una pantalla en blanco (§11). */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn("block animate-skeleton rounded-boton-s bg-divisor", className)} />;
}

/** Esqueleto de una lista de filas (`ListRow`). */
export function SkeletonLista({ filas = 3 }: { filas?: number }) {
  return (
    <div
      role="status"
      aria-label="Cargando"
      className="divide-y-[1.5px] divide-divisor overflow-hidden rounded-tarjeta border border-borde shadow-tarjeta bg-tarjeta"
    >
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="flex items-center gap-3.5 px-4 py-3">
          <Skeleton className="size-11 shrink-0" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4.5 w-3/5" />
            <Skeleton className="h-3.5 w-2/5" />
          </div>
        </div>
      ))}
    </div>
  );
}
