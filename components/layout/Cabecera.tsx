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
        "superficie-oscura -mx-5 -mt-[max(0.75rem,env(safe-area-inset-top))] flex flex-col bg-marca-oscuro px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-4 text-blanco",
        "compu:contents compu:text-tinta",
        className,
      )}
    >
      {/* Una sola línea (pedido de Ivana, 15/12): volver, el título y el menú, para no ocupar espacio.
          El menú está en todas las pantallas para ir a otra sección sin pasar por el Inicio; en la compu va en la barra de arriba. */}
      <div className="flex min-h-12 items-center gap-1">
        {volver && (
          <Link
            href={volver.href}
            aria-label={`Volver a ${volver.texto}`}
            title={`Volver a ${volver.texto}`}
            className="-ml-3.5 flex size-12 shrink-0 items-center justify-center rounded-full text-blanco hover:bg-blanco/10 compu:hidden"
          >
            <ChevronLeft aria-hidden className="size-7" strokeWidth={2.4} />
          </Link>
        )}
        <h1
          className={cn(
            "min-w-0 flex-1 text-display break-normal compu:text-h1-compu",
            // Títulos largos ("Configuración", "Recorrido de hoy"): más chicos en el celu para no partir la palabra
            // al lado del Menú (QA 15/12).
            typeof titulo === "string" && titulo.length > 12 && "max-compu:text-[1.5rem] max-compu:leading-tight",
            typeof titulo === "string" && titulo.length > 9 && titulo.length <= 12 && "max-compu:text-[1.75rem] max-compu:leading-tight",
            compuOculto && "compu:sr-only",
          )}
        >
          {titulo}
        </h1>
        <div className="shrink-0 compu:hidden">
          <Suspense fallback={null}>
            <MenuSesion claro />
          </Suspense>
        </div>
      </div>
      {accion && <div className="mt-1 flex flex-wrap items-center gap-x-4">{accion}</div>}
      {bajada && <div className="mt-1 text-cuerpo text-sobre-oscuro-suave compu:text-tinta-media">{bajada}</div>}
    </div>
  );
}
