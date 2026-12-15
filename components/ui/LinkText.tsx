import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/cn";

const claseLink =
  // Rediseño 15/12: subrayado fino y más suave (se marca al pasar el mouse); los links en el azul de la marca.
  "inline-flex min-h-12 items-center gap-2 text-cuerpo font-bold underline decoration-[1.5px] decoration-current/45 " +
  "underline-offset-[5px] hover:decoration-current [&_svg]:size-5 [&_svg]:shrink-0";

type Tono = "tinta" | "accion" | "peligro" | "claro";
const tonos: Record<Tono, string> = {
  tinta: "text-marca",
  accion: "text-accion",
  peligro: "text-peligro",
  claro: "text-blanco",
};

type LinkTextProps = Omit<ComponentProps<typeof Link>, "className"> & {
  tono?: Tono;
  icono?: ReactNode;
  className?: string;
};

/** Link de texto subrayado, 17 px, 700, alto mínimo 48 px (§5.3). */
export function LinkText({ tono = "tinta", icono, className, children, ...resto }: LinkTextProps) {
  return (
    <Link className={cn(claseLink, tonos[tono], className)} {...resto}>
      {icono}
      {children}
    </Link>
  );
}

type LinkTextButtonProps = Omit<ComponentProps<"button">, "className"> & {
  tono?: Tono;
  icono?: ReactNode;
  className?: string;
};

/** Mismo aspecto que `LinkText` para acciones que no navegan. */
export function LinkTextButton({
  tono = "tinta",
  icono,
  className,
  children,
  type = "button",
  ...resto
}: LinkTextButtonProps) {
  return (
    <button type={type} className={cn(claseLink, tonos[tono], className)} {...resto}>
      {icono}
      {children}
    </button>
  );
}

type BackLinkProps = Omit<ComponentProps<typeof Link>, "className" | "children"> & {
  /** Texto del link. Por defecto "Volver". */
  texto?: string;
  className?: string;
};

/** Chevron + "Volver", 17 px, alto 48 px (§5.3). Va en las pantallas de flujo, sin menú. */
export function BackLink({ texto = "Volver", className, ...resto }: BackLinkProps) {
  return (
    <Link
      className={cn(
        "inline-flex min-h-12 w-fit items-center gap-1 self-start rounded-full border border-borde bg-tarjeta pr-4 pl-2.5 text-cuerpo font-semibold text-tinta shadow-tarjeta hover:bg-hover",
        className,
      )}
      {...resto}
    >
      <ChevronLeft aria-hidden className="size-6" strokeWidth={2.4} />
      {texto}
    </Link>
  );
}
