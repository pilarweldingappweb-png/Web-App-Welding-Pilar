import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

export type PasoCheck = { id: string; titulo: ReactNode; listo: boolean; activo?: boolean; accion?: ReactNode; contenido?: ReactNode };

/** Pasos con círculo (pendiente: borde; listo: verde con check) + título + acción a la derecha. */
export function StepChecklist({ pasos, etiqueta, className }: { pasos: PasoCheck[]; etiqueta: string; className?: string }) {
  return (
    <ol aria-label={etiqueta} className={cn("overflow-hidden rounded-tarjeta border border-divisor bg-tarjeta divide-y divide-divisor", className)}>
      {pasos.map((p) => (
        <li key={p.id} className="flex flex-col gap-3 px-4 py-3.5">
          <div className="flex min-h-12 items-center gap-3.5">
            <span
              aria-hidden
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-full border-2",
                p.listo ? "border-ok bg-ok text-blanco" : p.activo ? "border-accion" : "border-borde",
              )}
            >
              {p.listo && <Check className="size-5" strokeWidth={3} />}
            </span>
            <span className="min-w-0 flex-1 text-cuerpo-l font-bold">
              {p.titulo}
              <span className="sr-only">{p.listo ? " · listo" : " · falta"}</span>
            </span>
            {p.accion}
          </div>
          {p.contenido}
        </li>
      ))}
    </ol>
  );
}
