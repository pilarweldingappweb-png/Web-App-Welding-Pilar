import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/cn";

const claseLink =
  "inline-flex min-h-12 items-center gap-2 text-cuerpo font-bold underline decoration-2 " +
  "underline-offset-4 hover:decoration-[3px] [&_svg]:size-5 [&_svg]:shrink-0";

type Tono = "tinta" | "accion" | "peligro" | "claro";
const tonos: Record<Tono, string> = {
  tinta: "text-tinta",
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
        "-ml-1 inline-flex min-h-12 items-center gap-1.5 pr-3 text-cuerpo font-bold text-tinta",
        className,
      )}
      {...resto}
    >
      <ChevronLeft aria-hidden className="size-6" strokeWidth={2.4} />
      {texto}
    </Link>
  );
}
