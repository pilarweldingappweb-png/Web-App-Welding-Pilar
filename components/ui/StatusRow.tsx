import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export type TonoFila = "ok" | "alerta" | "peligro" | "info" | "retiro" | "marca" | "neutro";

const FRANJA: Record<TonoFila, string> = {
  ok: "bg-ok",
  alerta: "bg-alerta",
  peligro: "bg-peligro",
  info: "bg-info",
  retiro: "bg-retiro",
  marca: "bg-marca-oscuro",
  neutro: "bg-borde",
};

const ICONO: Record<TonoFila, string> = {
  ok: "text-ok",
  alerta: "text-alerta-texto",
  peligro: "text-peligro",
  info: "text-info",
  retiro: "text-retiro",
  marca: "text-marca-oscuro",
  neutro: "text-tinta-media",
};

type StatusRowProps = {
  tono: TonoFila;
  titulo: ReactNode;
  bajada?: ReactNode;
  icono?: ReactNode;
  /** A la derecha: monto, dato. */
  extra?: ReactNode;
  href?: string;
  onClick?: () => void;
  /** Título del color del estado (para "1 prueba vencida"). */
  tituloTono?: boolean;
  className?: string;
};

const TITULO: Record<TonoFila, string> = {
  ok: "text-ok-texto",
  alerta: "text-alerta-texto",
  peligro: "text-peligro-texto",
  info: "text-info-texto",
  retiro: "text-retiro",
  marca: "text-tinta",
  neutro: "text-tinta",
};

/**
 * Fila de estado (Taller claro, dic-2026): 64 px en tarjeta con franja izquierda de 4 px del color del estado,
 * ícono, título 17 px y bajada 15 px; a la derecha monto, dato o chevron. Va dentro de `RowGroup`.
 */
export function StatusRow({ tono, titulo, bajada, icono, extra, href, onClick, tituloTono = false, className }: StatusRowProps) {
  const navegable = Boolean(href || onClick);
  const contenido = (
    <>
      <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1", FRANJA[tono])} />
      {icono && (
        <span aria-hidden className={cn("shrink-0 [&_svg]:size-6", ICONO[tono])}>
          {icono}
        </span>
      )}
      {/* Si el monto no entra al lado del texto (columna angosta), baja debajo en vez de cortarse (rediseño 18/12). */}
      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
        <span className="min-w-[min(100%,8rem)] flex-1">
          <span className={cn("block text-cuerpo font-bold", tituloTono ? TITULO[tono] : "text-tinta")}>{titulo}</span>
          {bajada && <span className="block text-secundario text-tinta-suave">{bajada}</span>}
        </span>
        {extra && <span className="shrink-0 whitespace-nowrap">{extra}</span>}
      </span>
      {navegable && <ChevronRight aria-hidden className="size-6 shrink-0 text-tinta-media" strokeWidth={2.2} />}
    </>
  );
  const clase = cn(
    "relative flex min-h-16 w-full items-center gap-3.5 bg-tarjeta py-3 pr-4 pl-5 text-left",
    navegable && "hover:bg-hover active:bg-hover",
    className,
  );
  if (href)
    return (
      <Link href={href} className={clase}>
        {contenido}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={clase}>
        {contenido}
      </button>
    );
  return <div className={clase}>{contenido}</div>;
}

/** Varias filas en una sola tarjeta con radio 18 y divisores de 1 px. */
export function RowGroup({ children, className, etiqueta }: { children: ReactNode; className?: string; etiqueta?: string }) {
  return (
    <div
      role={etiqueta ? "list" : undefined}
      aria-label={etiqueta}
      className={cn("overflow-hidden rounded-tarjeta border border-divisor bg-tarjeta divide-y divide-divisor", className)}
    >
      {children}
    </div>
  );
}
