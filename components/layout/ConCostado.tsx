import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Pantallas de flujo en la compu (19/12): el formulario en su columna de 640 px y, a la derecha, lo que ayuda a
 * completarlo (lo que debe el cliente, el historial del tubo, el mapa). Antes quedaba media pantalla vacía.
 * En el celu y la tablet el costado no se muestra, o va abajo si `costadoEnCelu`.
 */
export function ConCostado({
  children,
  costado,
  costadoEnCelu = false,
  className,
}: {
  children: ReactNode;
  /** Sin costado (por ejemplo, el empleado no ve el historial): solo el formulario. */
  costado: ReactNode;
  costadoEnCelu?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flujo-ancho flex flex-1 flex-col gap-4",
        "compu:grid compu:grid-cols-[minmax(0,40rem)_minmax(0,1fr)] compu:items-start compu:gap-10",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-4 compu:gap-6">{children}</div>
      <aside className={cn("min-w-0 flex-col gap-4 compu:sticky compu:top-6 compu:flex", costadoEnCelu ? "flex" : "hidden")}>{costado}</aside>
    </div>
  );
}
