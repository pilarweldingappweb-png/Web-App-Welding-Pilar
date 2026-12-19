import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/cn";
import { MenuSesion } from "@/components/layout/MenuSesion";

type CabeceraProps = {
  titulo: ReactNode;
  /** Link para volver, solo en el celu (en la compu está la barra de arriba). */
  volver?: { href: string; texto: string };
  /** Algo a la derecha del título ("Cargar varios"). */
  accion?: ReactNode;
  /** Bajada debajo del título. */
  bajada?: ReactNode;
  /** En la compu el título queda solo para el lector de pantalla (Clientes, con la lista al costado). */
  compuOculto?: boolean;
  className?: string;
};

/**
 * Encabezado estándar de las pantallas principales (rediseño 18/12).
 * Celu: volver, título y menú en una sola fila, como una app; la acción va debajo.
 * Compu: título a la izquierda y la acción principal a la derecha, en la misma fila (el menú está en la barra de arriba).
 */
export function Cabecera({ titulo, volver, accion, bajada, compuOculto = false, className }: CabeceraProps) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex min-h-12 items-center gap-1 compu:hidden">
        {volver && (
          <Link
            href={volver.href}
            aria-label={`Volver a ${volver.texto}`}
            className="-ml-3 flex size-12 shrink-0 items-center justify-center rounded-boton-s text-tinta hover:bg-hover active:bg-hover"
          >
            <ChevronLeft aria-hidden className="size-7" strokeWidth={2.4} />
          </Link>
        )}
        {/* Una palabra que no entra ("Configuración" con letra grande a 320 px) se separa en sílabas con guion (19/12). */}
        <h1 className="min-w-0 flex-1 text-display hyphens-auto">{titulo}</h1>
        <Suspense fallback={null}>
          <MenuSesion />
        </Suspense>
      </div>
      {accion && <div className="flex flex-wrap items-center gap-x-4 gap-y-2 compu:hidden">{accion}</div>}
      <div className="hidden flex-wrap items-center justify-between gap-x-4 gap-y-2 compu:flex">
        <h1 className={cn("min-w-0 text-h1-compu", compuOculto && "sr-only")}>{titulo}</h1>
        {accion && <div className="flex flex-wrap items-center gap-x-4 gap-y-2">{accion}</div>}
      </div>
      {bajada && <div className="text-cuerpo text-tinta-suave">{bajada}</div>}
    </div>
  );
}
