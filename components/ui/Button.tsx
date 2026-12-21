import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";

export type ButtonVariante = "primary" | "dark" | "outline" | "light" | "peligro";
export type ButtonTamanio = "L" | "M" | "S";

const base =
  // Las palabras de un botón nunca se parten ni llevan guion ("Car-gar"): si no entra, baja la palabra entera.
  "inline-flex items-center justify-center gap-2.5 font-bold text-center select-none hyphens-none break-normal " +
  "transition-[transform,box-shadow,background-color] duration-100 " +
  "disabled:opacity-55 aria-disabled:opacity-55 aria-disabled:pointer-events-none";

const tamanios: Record<ButtonTamanio, string> = {
  // Escala única (Ivana 15/12, "que sea coherente"): L 64 px = la acción principal de la pantalla,
  // M 52 px = secundarias, S 48 px = dentro de filas y tarjetas. Nada de alturas sueltas.
  L: "min-h-16 px-6 py-3 text-boton-l rounded-boton-l [&_svg]:size-6 [&_svg]:shrink-0",
  M: "min-h-13 px-5 py-2.5 text-boton-m rounded-boton-m [&_svg]:size-5.5 [&_svg]:shrink-0",
  S: "min-h-12 px-4 py-2 text-boton-s rounded-boton-s [&_svg]:size-5 [&_svg]:shrink-0",
};

const variantes: Record<ButtonVariante, string> = {
  // "Taller claro" (dic-2026): una sola acción naranja por pantalla; el resto en contorno o link.
  primary:
    "bg-accion text-blanco shadow-accion hover:bg-accion-hover " +
    "active:translate-y-0.5 active:shadow-accion-hundido",
  // Rediseño 18/12: sin botones negros. "dark" es el azul de la marca (acción fuerte que no es la principal).
  dark: "bg-marca-oscuro text-blanco hover:bg-marca-oscuro-hover active:translate-y-0.5",
  // Secundario: blanco con borde y texto azul.
  outline:
    "boton-secundario border-2 border-marca-oscuro bg-tarjeta text-marca-oscuro hover:bg-marca-claro active:translate-y-0.5",
  light: "border border-divisor bg-tarjeta text-tinta hover:bg-hover active:translate-y-0.5",
  /** Solo para confirmar acciones destructivas dentro de ConfirmDialog (§11). */
  peligro: "bg-peligro text-blanco hover:bg-peligro-texto active:translate-y-0.5",
};

interface Comunes {
  variante?: ButtonVariante;
  tamanio?: ButtonTamanio;
  /** Ancho completo (acción principal de la pantalla). */
  ancho?: boolean;
  icono?: ReactNode;
  /** Ícono después del texto (por ejemplo, la flecha de "Seguir"). */
  iconoFinal?: ReactNode;
  className?: string;
  children: ReactNode;
}

/**
 * Botón de opción (elegir uno entre varios: medio de pago, gas, "paga alquiler"): mismo alto y radio que el
 * botón M; el elegido en tinta (el azul marino queda para el bloque destacado de la pantalla).
 */
export function claseOpcion(elegida: boolean, className?: string): string {
  return cn(
    "min-h-13 rounded-boton-m border-2 px-3 py-2 text-boton-m font-bold transition-colors duration-100",
    elegida ? "border-marca-oscuro bg-marca-oscuro text-blanco" : "border-borde bg-tarjeta text-tinta hover:bg-hover",
    className,
  );
}

export function claseBoton({
  variante = "primary",
  tamanio = "M",
  ancho = false,
  className,
}: Pick<Comunes, "variante" | "tamanio" | "ancho" | "className">): string {
  return cn(base, tamanios[tamanio], variantes[variante], ancho && "w-full", className);
}

type ButtonProps = Comunes &
  Omit<ComponentProps<"button">, "children" | "className"> & {
    /** Muestra un indicador y bloquea el botón mientras procesa (§11 · doble toque). */
    procesando?: boolean;
  };

/** Botón del sistema (§5.3). Una sola variante `primary` por pantalla. */
export function Button({
  variante,
  tamanio,
  ancho,
  icono,
  iconoFinal,
  className,
  children,
  procesando = false,
  disabled,
  type = "button",
  ...resto
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || procesando}
      aria-busy={procesando || undefined}
      data-variant={variante ?? "primary"}
      className={claseBoton({ variante, tamanio, ancho, className })}
      {...resto}
    >
      {procesando ? <LoaderCircle aria-hidden className="animate-spin" /> : icono}
      <span>{children}</span>
      {iconoFinal}
    </button>
  );
}

type ButtonLinkProps = Comunes & Omit<ComponentProps<typeof Link>, "children" | "className">;

/** Mismo aspecto que `Button`, pero navega. */
export function ButtonLink({
  variante,
  tamanio,
  ancho,
  icono,
  iconoFinal,
  className,
  children,
  ...resto
}: ButtonLinkProps) {
  return (
    // Los archivos de /api (PDF, etiquetas, Excel) no son páginas: precargarlos da 404 en la consola (auditoría 20/12, A-05).
    <Link
      data-variant={variante ?? "primary"}
      className={claseBoton({ variante, tamanio, ancho, className })}
      {...resto}
      prefetch={typeof resto.href === "string" && resto.href.startsWith("/api/") ? false : resto.prefetch}
    >
      {icono}
      <span>{children}</span>
      {iconoFinal}
    </Link>
  );
}
