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
 * Encabezado de las pantallas principales ("Taller claro", dic-2026): claro, sin franja azul.
 * Arriba "Volver" (48 px) y el Menú (para ir a otra sección sin pasar por el Inicio, pedido de Ivana 15/12);
 * debajo el título de 28 px. En la compu: título grande sobre el fondo (el menú está en la barra de arriba).
 */
export function Cabecera({ titulo, volver, accion, bajada, compuOculto = false, className }: CabeceraProps) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex min-h-12 items-center justify-between gap-3 compu:hidden">
        {volver ? (
          <Link
            href={volver.href}
            className="-ml-1 inline-flex min-h-12 items-center gap-1.5 pr-3 text-cuerpo-l font-bold text-tinta"
          >
            <ChevronLeft aria-hidden className="size-6" strokeWidth={2.4} />
            {volver.texto}
          </Link>
        ) : (
          <span />
        )}
        <Suspense fallback={null}>
          <MenuSesion />
        </Suspense>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className={cn("min-w-0 text-display compu:text-h1-compu", compuOculto && "compu:sr-only")}>{titulo}</h1>
        {accion && <div className="flex flex-wrap items-center gap-x-4">{accion}</div>}
      </div>
      {bajada && <div className="text-cuerpo text-tinta-suave">{bajada}</div>}
    </div>
  );
}
