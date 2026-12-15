import Link from "next/link";
import type { ReactNode } from "react";
import { CircleCheck, Clock, Search, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";

export type AlertTono = "ok" | "alerta" | "peligro" | "oscura";

const estilos: Record<AlertTono, string> = {
  ok: "bg-ok-bg text-ok-texto border-l-ok",
  alerta: "bg-alerta-bg text-alerta-texto border-l-alerta",
  peligro: "bg-peligro-bg text-peligro-texto border-l-peligro",
  oscura: "superficie-oscura bg-marca-oscuro text-blanco border-l-accion",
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
  className?: string;
};

/** Fila de aviso con ícono, título y bajada (§5.4). */
export function AlertRow({ tono, titulo, bajada, icono, href, className }: AlertRowProps) {
  const contenido = (
    <>
      <span aria-hidden className="mt-0.5 shrink-0 [&_svg]:size-6">
        {icono ?? iconoPorDefecto[tono]}
      </span>
      <span className="min-w-0">
        <span className="block text-cuerpo font-bold">{titulo}</span>
        {bajada && (
          <span
            className={cn(
              "block text-secundario",
              tono === "oscura" ? "text-sobre-oscuro-suave" : "opacity-90",
            )}
          >
            {bajada}
          </span>
        )}
      </span>
    </>
  );
  const clase = cn(
    // Rediseño 15/12: fondo de color suave y una barra a la izquierda, en vez de recuadro.
    "flex items-start gap-3 rounded-boton-l border-l-4 px-4 py-3.5",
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
