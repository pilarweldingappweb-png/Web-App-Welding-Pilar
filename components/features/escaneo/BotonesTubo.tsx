import Link from "next/link";
import { Keyboard, ScanLine } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Los dos caminos para registrar un tubo, uno al lado del otro (§9.2; Ivana, 23/12): la cámara, en naranja, y
 * escribir el número, para los tubos sin etiqueta. Un solo naranja por pantalla.
 */
export function BotonesTubo() {
  const clase = "flex min-h-28 min-w-0 flex-col items-start justify-between gap-3 rounded-tarjeta p-4 transition-transform active:translate-y-0.5";
  const icono = "flex size-12 shrink-0 items-center justify-center rounded-boton-m [&_svg]:size-7.5";
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <Link href="/escanear" data-variant="primary" className={cn(clase, "bg-accion text-blanco shadow-accion hover:bg-accion-hover")}>
        <span className={cn(icono, "bg-blanco/15")}>
          <ScanLine aria-hidden strokeWidth={2.4} />
        </span>
        <span className="text-h2 font-extrabold">Escanear un tubo</span>
      </Link>
      <Link href="/escanear?manual=1" className={cn(clase, "border-2 border-borde bg-tarjeta text-tinta hover:bg-hover")}>
        <span className={cn(icono, "bg-hover")}>
          <Keyboard aria-hidden strokeWidth={2.2} />
        </span>
        <span className="text-h2 font-extrabold">Escribir el número</span>
      </Link>
    </div>
  );
}
