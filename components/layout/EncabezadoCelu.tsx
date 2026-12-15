"use client";

import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Encabezado del celu: isotipo de 32 px + "Welding Pilar" en texto (§5.0), y una acción a la derecha
 * (en el Inicio, el botón "Aa"). Fondo sólido, sin blur ni transparencias (Tarea 3): cuando el contenido
 * pasa por debajo aparece solo una línea de 1 px.
 */
export function EncabezadoCelu({ accion, className, oscuro = false }: { accion?: ReactNode; className?: string; oscuro?: boolean }) {
  const [conScroll, setConScroll] = useState(false);
  useEffect(() => {
    const revisar = () => setConScroll(window.scrollY > 4);
    revisar();
    window.addEventListener("scroll", revisar, { passive: true });
    return () => window.removeEventListener("scroll", revisar);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-[env(safe-area-inset-top)] z-30 -mx-5 flex min-h-12 items-center justify-between gap-3 border-b px-5",
        oscuro ? "border-transparent bg-marca-oscuro text-blanco" : cn("bg-papel", conScroll ? "border-divisor" : "border-transparent"),
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <Image src="/marca/isotipo-welding-pilar.png" alt="" width={157} height={156} priority className="size-8 shrink-0" />
        {/* Nunca partido ("Weldi / ng"): en un renglón, y si no entra (menos de 360 px, o letra grande en menos
            de 400 px) queda solo el ícono; el nombre sigue para el lector de pantalla. */}
        <span className="text-cuerpo-l font-extrabold tracking-titulo whitespace-nowrap max-[22.5rem]:sr-only [html[data-letra=grande]_&]:max-[25rem]:sr-only">
          Welding Pilar
        </span>
      </div>
      {accion}
    </header>
  );
}
