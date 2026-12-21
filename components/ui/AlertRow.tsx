import Link from "next/link";
import type { ReactNode } from "react";
import { CircleCheck, Clock, Search, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";

export type AlertTono = "ok" | "alerta" | "peligro" | "oscura";

// Taller claro (dic-2026): fila clara en tarjeta con franja de 4 px del color del estado (como StatusRow).
// La variante "oscura" deja de ser un bloque azul: queda clara con franja azul marino.
const estilos: Record<AlertTono, string> = {
  ok: "border-l-ok [&_.icono]:text-ok [&_.titulo]:text-ok-texto",
  alerta: "border-l-alerta [&_.icono]:text-alerta-texto [&_.titulo]:text-alerta-texto",
  peligro: "border-l-peligro [&_.icono]:text-peligro [&_.titulo]:text-peligro-texto",
  oscura: "border-l-marca-oscuro [&_.icono]:text-marca-oscuro [&_.titulo]:text-tinta",
};

const iconoPorDefecto: Record<AlertTono, ReactNode> = {
  ok: <CircleCheck aria-hidden />,
  alerta: <TriangleAlert aria-hidden />,
  peligro: <Clock aria-hidden />,
  oscura: <Search aria-hidden />,
};

type AlertRowProps = {
  tono: AlertTono;
  titulo: string;
  bajada?: ReactNode;
  icono?: ReactNode;
  href?: string;
  /** Botón debajo de la bajada (no va junto con href). */
  accion?: ReactNode;
  className?: string;
};

/** Fila de aviso con ícono, título y bajada (§5.4). */
export function AlertRow({ tono, titulo, bajada, icono, href, accion, className }: AlertRowProps) {
  const contenido = (
    <>
      <span aria-hidden className="icono mt-0.5 shrink-0 [&_svg]:size-6">
        {icono ?? iconoPorDefecto[tono]}
      </span>
      <span className="min-w-0">
        <span className="titulo block text-cuerpo font-bold">{titulo}</span>
        {bajada && (
          <span
            className={cn(
              "block text-secundario",
              "text-tinta-suave",
            )}
          >
            {bajada}
          </span>
        )}
        {accion && <span className="mt-2.5 flex">{accion}</span>}
      </span>
    </>
  );
  const clase = cn(
    // Rediseño 15/12: fondo de color suave y una barra a la izquierda, en vez de recuadro.
    "flex min-h-16 items-start gap-3 rounded-boton-l border border-l-4 border-divisor bg-tarjeta px-4 py-3.5 text-tinta",
    estilos[tono],
    href && "transition-transform active:translate-y-0.5",
    className,
  );
  return href ? (
    <Link href={href} className={clase}>
      {contenido}
    </Link>
  ) : (
    <div className={clase}>{contenido}</div>
  );
}
