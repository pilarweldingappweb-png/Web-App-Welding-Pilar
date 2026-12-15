import type { ReactNode } from "react";
import { Check, CircleAlert, Info, TriangleAlert, Circle } from "lucide-react";
import { cn } from "@/lib/cn";

export type Estado = "ok" | "alerta" | "peligro" | "info" | "neutro";

const estilos: Record<Estado, string> = {
  ok: "bg-ok-bg text-ok-texto",
  alerta: "bg-alerta-bg text-alerta-texto",
  peligro: "bg-peligro-bg text-peligro-texto",
  info: "bg-info-bg text-info-texto",
  neutro: "bg-hover text-tinta-media",
};

const iconos: Record<Estado, ReactNode> = {
  ok: <Check aria-hidden strokeWidth={2.6} />,
  alerta: <TriangleAlert aria-hidden strokeWidth={2.4} />,
  peligro: <CircleAlert aria-hidden strokeWidth={2.4} />,
  info: <Info aria-hidden strokeWidth={2.4} />,
  neutro: <Circle aria-hidden strokeWidth={2.4} />,
};

type StatusBadgeProps = {
  estado: Estado;
  children: ReactNode;
  /** Reemplaza el ícono por defecto del estado. */
  icono?: ReactNode;
  /** Pill sólida (sobre fondos oscuros, como la tarjeta del tubo). */
  solido?: boolean;
  className?: string;
};

/**
 * Pill con ícono + texto (§5.4). Los estados nunca se comunican solo con color (§5.1).
 */
export function StatusBadge({ estado, children, icono, solido = false, className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex w-fit max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-minimo font-bold ring-1 ring-current/20 ring-inset",
        "[&_svg]:size-4 [&_svg]:shrink-0",
        solido && estado === "ok" ? "bg-ok text-blanco" : estilos[estado],
        className,
      )}
    >
      {icono ?? iconos[estado]}
      <span className="min-w-0">{children}</span>
    </span>
  );
}

const textos: Record<Estado, string> = {
  ok: "text-ok-texto",
  alerta: "text-alerta-texto",
  peligro: "text-peligro-texto",
  info: "text-info-texto",
  neutro: "text-tinta-media",
};

/** Estado como renglón (ícono + texto de color, sin pastilla): en las listas del celu no se parte (QA 14/12). */
export function EstadoLinea({ estado, children, className }: { estado: Estado; children: ReactNode; className?: string }) {
  return (
    <span className={cn("flex items-center gap-1.5 text-secundario font-bold [&_svg]:size-4 [&_svg]:shrink-0", textos[estado], className)}>
      {iconos[estado]}
      <span className="min-w-0">{children}</span>
    </span>
  );
}
