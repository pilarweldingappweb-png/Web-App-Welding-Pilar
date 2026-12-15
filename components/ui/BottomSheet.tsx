"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

type BottomSheetProps = {
  abierto: boolean;
  onCerrar: () => void;
  titulo: string;
  children: ReactNode;
  className?: string;
};

/**
 * Hoja que sube desde abajo (§5.4). Usa `<dialog>` nativo: atrapa el foco, cierra con Escape
 * y con un toque en el velo. En compu se muestra centrada.
 */
export function BottomSheet({ abierto, onCerrar, titulo, children, className }: BottomSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (abierto && !dialogo.open) dialogo.showModal();
    if (!abierto && dialogo.open) {
      // iPhone (15/12): si se cierra con el teclado abierto, Safari deja la pantalla corrida y los toques
      // caen en otro lugar que los botones. Primero se baja el teclado.
      const activo = document.activeElement;
      if (activo instanceof HTMLElement && dialogo.contains(activo)) activo.blur();
      dialogo.close();
    }
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      onClose={onCerrar}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
      className={cn(
        "m-0 mt-auto max-h-[90dvh] w-full max-w-none overscroll-contain animate-hoja rounded-t-tarjeta bg-tarjeta p-0 text-tinta",
        "backdrop:bg-velo compu:m-auto compu:max-w-xl compu:rounded-tarjeta",
        className,
      )}
    >
      <div className="flex flex-col gap-4 px-5 pt-3 pb-5 pb-seguro">
        <span aria-hidden className="mx-auto h-1.5 w-12 rounded-full bg-borde compu:hidden" />
        <div className="flex items-start justify-between gap-3">
          <h2 id={idTitulo} className="pt-2 text-h2">
            {titulo}
          </h2>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="-mr-2 flex size-12 shrink-0 items-center justify-center rounded-boton-s hover:bg-hover"
          >
            <X aria-hidden className="size-6" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
