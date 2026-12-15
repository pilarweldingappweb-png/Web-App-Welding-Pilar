import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type CardProps = ComponentProps<"div"> & {
  /** Sin padding interno (para listas con filas a sangre). */
  sinPadding?: boolean;
};

/** Tarjeta clara: radio 20, borde 1,5 px (§5.4). */
export function Card({ sinPadding = false, className, ...resto }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-tarjeta border border-borde shadow-tarjeta bg-tarjeta",
        !sinPadding && "p-4.5",
        className,
      )}
      {...resto}
    />
  );
}

/** Tarjeta oscura en el azul marino de la marca, texto blanco (§5.4). */
export function CardDark({ sinPadding = false, className, ...resto }: CardProps) {
  return (
    <div
      className={cn(
        "superficie-oscura rounded-tarjeta bg-marca-oscuro text-blanco shadow-elevada",
        !sinPadding && "p-4.5",
        className,
      )}
      {...resto}
    />
  );
}
