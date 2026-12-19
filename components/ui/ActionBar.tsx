import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Barra fija abajo con la acción de la pantalla (64 px) y, si hace falta, una línea chica arriba
 * ("Falta: firma y nombre"). En pantallas de calle y formularios (Taller claro). Queda pegada al pie
 * cuando el contenido es corto y sigue visible cuando es largo. `conMenu`: deja lugar al menú de abajo.
 * En la compu va en su lugar, sin barra.
 */
export function ActionBar({ children, nota, conMenu = false, className }: { children: ReactNode; nota?: ReactNode; conMenu?: boolean; className?: string }) {
  return (
    <div
      className={cn(
        "sticky z-20 -mx-5 mt-auto flex flex-col gap-2 border-t border-divisor bg-tarjeta px-5 pt-3",
        conMenu ? "bottom-[calc(5.5rem+env(safe-area-inset-bottom))] pb-3" : "bottom-0 -mb-8 pb-[max(1rem,env(safe-area-inset-bottom))]",
        "compu:static compu:mx-0 compu:mt-2 compu:mb-0 compu:border-0 compu:bg-transparent compu:p-0",
        className,
      )}
    >
      {nota && <p className="text-center text-secundario text-tinta-suave">{nota}</p>}
      {children}
    </div>
  );
}
