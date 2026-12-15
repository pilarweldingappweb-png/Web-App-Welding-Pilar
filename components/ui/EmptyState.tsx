import type { ReactNode } from "react";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/cn";

type EmptyStateProps = {
  icono?: ReactNode;
  titulo: string;
  bajada?: string;
  /** La acción que resuelve el vacío ("Cargar factura"). */
  accion?: ReactNode;
  className?: string;
};

/** Estado vacío con frase y acción (§11). */
export function EmptyState({ icono, titulo, bajada, accion, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-tarjeta border border-borde bg-tarjeta px-5 py-9 text-center shadow-tarjeta",
        className,
      )}
    >
      {/* Siempre con ícono: un vacío sin dibujo parecía un error (QA 15/12). */}
      <span aria-hidden className="flex size-14 items-center justify-center rounded-full bg-info-bg text-marca [&_svg]:size-7">
        {icono ?? <Inbox />}
      </span>
      <p className="text-cuerpo-l font-bold">{titulo}</p>
      {bajada && <p className="max-w-sm text-secundario text-tinta-suave">{bajada}</p>}
      {accion && <div className="mt-1">{accion}</div>}
    </div>
  );
}
