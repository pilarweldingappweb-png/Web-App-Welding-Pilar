"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Check } from "lucide-react";

type ToastContexto = { mostrar: (texto: string) => void };

const Contexto = createContext<ToastContexto | null>(null);

const DURACION_MS = 2600; // §5.4

/** Proveedor de toasts. Va una sola vez, en el layout raíz. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [mensaje, setMensaje] = useState<{ id: number; texto: string } | null>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);

  const mostrar = useCallback((texto: string) => {
    if (temporizador.current) clearTimeout(temporizador.current);
    setMensaje({ id: Date.now(), texto });
    temporizador.current = setTimeout(() => setMensaje(null), DURACION_MS);
  }, []);

  useEffect(() => () => {
    if (temporizador.current) clearTimeout(temporizador.current);
  }, []);

  return (
    <Contexto.Provider value={{ mostrar }}>
      {children}
      {/* La región existe siempre para que los lectores de pantalla anuncien el cambio. */}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4 compu:bottom-8"
      >
        {mensaje && (
          <div
            key={mensaje.id}
            className="flex max-w-[26rem] animate-toast items-center gap-3 rounded-boton-l bg-tinta px-5 py-4 text-cuerpo font-bold text-tarjeta"
          >
            <Check aria-hidden className="size-5.5 shrink-0 text-ok-bg" strokeWidth={2.8} />
            <span>{mensaje.texto}</span>
          </div>
        )}
      </div>
    </Contexto.Provider>
  );
}

/** `const { mostrar } = useToast(); mostrar("Remito guardado");` */
export function useToast(): ToastContexto {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error("useToast tiene que usarse dentro de ToastProvider");
  return contexto;
}
