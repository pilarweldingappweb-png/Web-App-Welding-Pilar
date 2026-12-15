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
 * Rediseño 15/12: en el celu, cada pantalla principal arranca con una franja azul marino (como el Inicio).
 * En la compu se ve como antes: título grande sobre el fondo, sin franja (`compu:contents`).
 */
export function Cabecera({ titulo, volver, accion, bajada, compuOculto = false, className }: CabeceraProps) {
  return (
    <div
      className={cn(
        "superficie-oscura -mx-5 -mt-[max(0.75rem,env(safe-area-inset-top))] flex flex-col rounded-b-[1.75rem] bg-marca-oscuro px-5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-5 text-blanco",
        "compu:contents compu:text-tinta",
        className,
      )}
    >
      {/* Arriba: volver a la izquierda y el menú a la derecha, en todas las pantallas (pedido de Ivana, 15/12:
          ir a otra sección sin pasar por el Inicio). En la compu el menú está en la barra de arriba. */}
      <div className="flex min-h-12 items-center justify-between gap-3 compu:hidden">
        {volver ? (
          <Link
            href={volver.href}
            className="-ml-1 inline-flex min-h-12 w-fit items-center gap-1.5 pr-3 text-cuerpo font-bold text-sobre-oscuro-suave hover:text-blanco"
          >
            <ChevronLeft aria-hidden className="size-6" strokeWidth={2.4} />
            {volver.texto}
          </Link>
        ) : (
          <span />
        )}
        <Suspense fallback={null}>
          <MenuSesion claro />
        </Suspense>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className={cn("text-display compu:text-h1-compu", compuOculto && "compu:sr-only")}>{titulo}</h1>
        {accion}
      </div>
      {bajada && <div className="mt-1 text-cuerpo text-sobre-oscuro-suave compu:text-tinta-media">{bajada}</div>}
    </div>
  );
}
