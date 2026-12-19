import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export type IconoTono = "ok" | "alerta" | "peligro" | "info" | "retiro" | "neutro" | "accion";

const fondos: Record<IconoTono, string> = {
  ok: "bg-ok-bg text-ok",
  alerta: "bg-alerta-bg text-alerta-texto",
  peligro: "bg-peligro-bg text-peligro",
  info: "bg-info-bg text-info",
  retiro: "bg-retiro-bg text-retiro",
  neutro: "bg-hover text-tinta-media",
  accion: "bg-tarjeta text-accion",
};

type ListRowProps = {
  titulo: ReactNode;
  bajada?: ReactNode;
  icono?: ReactNode;
  iconoTono?: IconoTono;
  /** Contenido a la derecha (monto, cantidad) en lugar del chevron o junto a él. */
  extra?: ReactNode;
  href?: string;
  onClick?: () => void;
  /** Oculta el chevron aunque la fila sea navegable. */
  sinChevron?: boolean;
  /** Con `href`: reemplaza la entrada del historial y avisa al navegar (cerrar el menú). */
  replace?: boolean;
  onNavegar?: () => void;
  className?: string;
  /**
   * Sin el cuadrado del ícono en filas angostas (celu de 320 px): solo cuando es decorativo, como las
   * iniciales del cliente. Con el cuadrado, los nombres largos iban en 3 o 4 renglones (19/12).
   */
  iconoSoloAncho?: boolean;
};

/** Ícono en cuadrado de 44 px, título, bajada y chevron (§5.4). */
export function ListRow({
  titulo,
  bajada,
  icono,
  iconoTono = "neutro",
  extra,
  href,
  onClick,
  sinChevron = false,
  replace,
  onNavegar,
  className,
  iconoSoloAncho = false,
}: ListRowProps) {
  const navegable = Boolean(href || onClick);
  const contenido = (
    <>
      {icono && (
        <span
          aria-hidden
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-icono [&_svg]:size-6",
            iconoSoloAncho && "hidden @min-[18rem]:flex",
            fondos[iconoTono],
          )}
        >
          {icono}
        </span>
      )}
      <span className="min-w-0 flex-1 basis-0">
        {/* Un nombre con una palabra que no entra ("RESPONSABILIDAD" a 320 px) se separa en sílabas con guion,
            no en cualquier letra (QA 18/12, F-04). */}
        <span className="block text-cuerpo-l font-bold hyphens-auto">{titulo}</span>
        {bajada && <span className="block text-secundario text-tinta-suave">{bajada}</span>}
      </span>
      {/* Como mucho 45 % del ancho: un cartel largo ("En Metalúrgica y Tornería…") baja de renglón y nunca aplasta el título.
          En filas angostas (celu de 320 px) pasa abajo del texto, alineado con él. */}
      {extra && (
        <span
          className={cn(
            "order-last flex w-full min-w-0",
            "@min-[20rem]:order-none @min-[20rem]:w-auto @min-[20rem]:max-w-[45%] @min-[20rem]:justify-end @min-[20rem]:text-right",
            Boolean(icono) && (iconoSoloAncho ? "@min-[18rem]:pl-[3.625rem] @min-[20rem]:pl-0" : "pl-[3.625rem] @min-[20rem]:pl-0"),
          )}
        >
          {extra}
        </span>
      )}
      {navegable && !sinChevron && (
        <ChevronRight aria-hidden className="size-6 shrink-0 text-tinta-media" strokeWidth={2.2} />
      )}
    </>
  );
  const clase = cn(
    "@container flex min-h-16 w-full flex-wrap items-center gap-x-3.5 gap-y-1.5 px-4 py-3 text-left",
    navegable && "hover:bg-hover active:bg-hover",
    className,
  );
  if (href) {
    return (
      <Link href={href} replace={replace} onClick={onNavegar} className={clase}>
        {contenido}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={clase}>
        {contenido}
      </button>
    );
  }
  return <div className={clase}>{contenido}</div>;
}

/** Contenedor de filas: tarjeta con divisores entre ítems. */
export function ListGroup({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <div
      id={id}
      className={cn(
        "overflow-hidden rounded-tarjeta border border-divisor bg-tarjeta",
        "divide-y divide-divisor",
        className,
      )}
    >
      {children}
    </div>
  );
}
