import type { ReactNode } from "react";
import { Check, CircleAlert, Circle, Info, TriangleAlert, ArrowLeftRight } from "lucide-react";
import { cn } from "@/lib/cn";

export type TonoEstado = "ok" | "alerta" | "peligro" | "info" | "retiro" | "neutro";

const COLOR: Record<TonoEstado, string> = {
  ok: "text-ok-texto",
  alerta: "text-alerta-texto",
  peligro: "text-peligro-texto",
  info: "text-info-texto",
  retiro: "text-retiro",
  neutro: "text-tinta-media",
};

const ICONO: Record<TonoEstado, ReactNode> = {
  ok: <Check aria-hidden strokeWidth={2.6} />,
  alerta: <TriangleAlert aria-hidden strokeWidth={2.4} />,
  peligro: <CircleAlert aria-hidden strokeWidth={2.4} />,
  info: <Info aria-hidden strokeWidth={2.4} />,
  retiro: <ArrowLeftRight aria-hidden strokeWidth={2.4} />,
  neutro: <Circle aria-hidden strokeWidth={2.4} />,
};

/**
 * Estado en un renglón: ícono + palabra, del color del estado ("⚠ Prueba vence en 17 días").
 * "Taller claro" (dic-2026): reemplaza a la pastilla en las listas; nunca solo color.
 */
export function StatusText({
  tono,
  children,
  icono,
  className,
}: {
  tono: TonoEstado;
  children: ReactNode;
  icono?: ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-start gap-1.5 font-bold [&_svg]:mt-[0.15em] [&_svg]:size-[1.05em] [&_svg]:shrink-0", COLOR[tono], className)}>
      {icono ?? ICONO[tono]}
      <span className="min-w-0">{children}</span>
    </span>
  );
}
