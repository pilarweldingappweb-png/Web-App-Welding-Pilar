"use client";

import { observarTamano } from "@/lib/observar-tamano";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "./Button";

type BottomSheetProps = {
  abierto: boolean;
  onCerrar: () => void;
  titulo: string;
  children: ReactNode;
  className?: string;
  /** Hay algo cargado sin guardar: antes de cerrar con X, Escape, el velo o Volver, pregunta. */
  sinGuardar?: boolean;
};

/**
 * Hoja que sube desde abajo (§5.4). Usa `<dialog>` nativo: atrapa el foco, cierra con Escape, con un toque en
 * el velo, con la X y con Volver del celu (benchmarking UX 3.3). Si tiene algo cargado, pregunta antes. Si no
 * entra en la pantalla del celu, ocupa la pantalla entera. En compu se muestra centrada.
 */
export function BottomSheet({ abierto, onCerrar, titulo, children, className, sinGuardar = false }: BottomSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const contenido = useRef<HTMLDivElement>(null);
  const idTitulo = useId();
  const [preguntar, setPreguntar] = useState(false);
  const [llena, setLlena] = useState(false);
  const sucio = useRef(sinGuardar);
  const cerrarRef = useRef(onCerrar);
  useEffect(() => {
    sucio.current = sinGuardar;
    cerrarRef.current = onCerrar;
  });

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
  const [antes, setAntes] = useState(abierto);
  if (antes !== abierto) {
    setAntes(abierto);
    if (!abierto) setPreguntar(false);
  }

  // Volver del celu cierra la hoja: mientras está abierta hay una entrada repetida en el historial, marcada.
  useEffect(() => {
    if (!abierto) return;
    window.history.pushState({ ...(window.history.state as object), __hoja: idTitulo }, "", window.location.href);
    function alVolver() {
      if (sucio.current) {
        // Se queda: vuelve a poner la entrada y pregunta.
        window.history.pushState({ ...(window.history.state as object), __hoja: idTitulo }, "", window.location.href);
        setPreguntar(true);
        return;
      }
      cerrarRef.current();
    }
    window.addEventListener("popstate", alVolver);
    return () => window.removeEventListener("popstate", alVolver);
  }, [abierto, idTitulo]);

  // Si no entra en la pantalla, ocupa la pantalla entera (en el celu).
  useEffect(() => {
    const d = ref.current;
    const c = contenido.current;
    if (!abierto || !d || !c) return;
    const medir = () => setLlena(c.scrollHeight > window.innerHeight * 0.9);
    medir();
    return observarTamano(c, medir);
  }, [abierto]);

  /** Cierre que pide la persona (X, Escape, velo): saca la entrada del historial si sigue siendo la de la hoja. */
  function cerrar() {
    setPreguntar(false);
    const estado = window.history.state as { __hoja?: string } | null;
    onCerrar();
    // Saca la entrada repetida, así Volver después no "no hace nada". Solo en este cierre, que no navega.
    if (estado?.__hoja === idTitulo) window.history.back();
  }
  function pedirCerrar() {
    if (sinGuardar) setPreguntar(true);
    else cerrar();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      onCancel={(e) => {
        e.preventDefault();
        pedirCerrar();
      }}
      onClose={() => {
        if (abierto) onCerrar();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) pedirCerrar();
      }}
      className={cn(
        "m-0 mt-auto max-h-[90dvh] w-full max-w-none overscroll-contain animate-hoja rounded-t-tarjeta bg-tarjeta p-0 text-tinta",
        llena && "max-compu:h-dvh max-compu:max-h-dvh max-compu:rounded-none",
        "backdrop:bg-velo compu:m-auto compu:max-w-xl compu:rounded-tarjeta",
        className,
      )}
    >
      <div ref={contenido} className="flex flex-col gap-4 px-5 pt-3 pb-5 pb-seguro">
        <span aria-hidden className={cn("mx-auto h-1.5 w-12 rounded-full bg-borde compu:hidden", llena && "invisible")} />
        <div className="flex items-start justify-between gap-3">
          <h2 id={idTitulo} className="pt-2 text-h2">
            {titulo}
          </h2>
          <button
            type="button"
            onClick={pedirCerrar}
            aria-label="Cerrar"
            className="-mr-2 flex size-12 shrink-0 items-center justify-center rounded-boton-s hover:bg-hover"
          >
            <X aria-hidden className="size-6" />
          </button>
        </div>
        {preguntar && (
          <div role="alert" className="flex flex-col gap-3 rounded-tarjeta bg-alerta-bg p-4 text-alerta-texto">
            <p className="text-cuerpo-l font-bold">¿Cerrás sin guardar? Se pierde lo que cargaste.</p>
            <div className="flex flex-wrap gap-2.5">
              <Button variante="outline" tamanio="M" className="flex-1 basis-32" onClick={cerrar}>
                Cerrar igual
              </Button>
              <Button variante="dark" tamanio="M" className="flex-1 basis-32" onClick={() => setPreguntar(false)}>
                Seguir cargando
              </Button>
            </div>
          </div>
        )}
        {children}
      </div>
    </dialog>
  );
}
