import type { ComponentProps } from "react";
import { formatearDinero } from "@/lib/dinero";
import { fechaCorta, fechaRelativa } from "@/lib/fechas";
import { cn } from "@/lib/cn";

/** Código de tubo o número de remito en mono con cero tachado (§5.2). */
export function TubeCode({ className, ...resto }: ComponentProps<"span">) {
  return <span className={cn("codigo font-bold", className)} translate="no" {...resto} />;
}

/** Monto en pesos: `$43.000` (§5.4). `hero` 40 px (saldo, total de Cobros); `fila` 22 px, a la derecha. */
export function Money({
  monto,
  tamanio,
  className,
}: {
  monto: number;
  tamanio?: "hero" | "fila";
  className?: string;
}) {
  return (
    <span className={cn("cifra whitespace-nowrap", tamanio === "hero" && "text-monto-hero", tamanio === "fila" && "text-monto", className)}>
      {formatearDinero(monto)}
    </span>
  );
}

/** Fecha corta (`10/12/2026`) o relativa (`Hoy 09:42`, `hace 3 días`) (§5.4). */
export function DateText({
  fecha,
  relativa = false,
  ahora,
  className,
}: {
  fecha: Date;
  relativa?: boolean;
  /** Para pruebas y para el catálogo: fija "ahora". */
  ahora?: Date;
  className?: string;
}) {
  return (
    <time dateTime={fecha.toISOString()} className={cn("tabular-nums", className)}>
      {relativa ? fechaRelativa(fecha, ahora) : fechaCorta(fecha)}
    </time>
  );
}
