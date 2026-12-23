"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button } from "./Button";
import { cn } from "@/lib/cn";

type ConfirmDialogProps = {
  abierto: boolean;
  titulo: string;
  mensaje: string;
  /** Texto del botón que confirma ("Dar de baja", "Anular pago"). */
  textoConfirmar: string;
  /** Pide un motivo: obligatorio (anular y rechazar pago, §11) u "opcional" (baja de un tubo, Ivana 23/12). */
  pedirMotivo?: boolean | "opcional";
  procesando?: boolean;
  onConfirmar: (motivo: string) => void;
  onCancelar: () => void;
  /** Algo para elegir antes de confirmar (por ejemplo, a qué tanda). */
  children?: ReactNode;
};

/** Confirmación de una acción destructiva, con motivo obligatorio si hace falta (§11). */
export function ConfirmDialog({
  abierto,
  titulo,
  mensaje,
  textoConfirmar,
  pedirMotivo = false,
  procesando = false,
  onConfirmar,
  onCancelar,
  children,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [motivo, setMotivo] = useState("");
  const [intento, setIntento] = useState(false);

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (abierto && !dialogo.open) {
      dialogo.showModal();
      // Con el motivo opcional el foco va a Cancelar: en el campo, el celu abría el teclado sin necesidad.
      if (pedirMotivo === "opcional") dialogo.querySelector("button")?.focus();
    }
    if (!abierto && dialogo.open) dialogo.close();
  }, [abierto, pedirMotivo]);

  const faltaMotivo = pedirMotivo === true && motivo.trim().length < 3;

  function confirmar() {
    setIntento(true);
    if (faltaMotivo) return;
    onConfirmar(motivo.trim());
  }

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={`${id}-titulo`}
      aria-describedby={`${id}-mensaje`}
      onClose={() => {
        // Se cierra por Escape, por Cancelar o porque el padre lo cerró: queda limpio para la próxima.
        setMotivo("");
        setIntento(false);
        onCancelar();
      }}
      className="m-auto w-[calc(100%-2.5rem)] max-w-md rounded-tarjeta bg-tarjeta p-0 text-tinta backdrop:bg-velo"
    >
      <div className="flex flex-col gap-4 p-5">
        <h2 id={`${id}-titulo`} className="text-h2">
          {titulo}
        </h2>
        <p id={`${id}-mensaje`} className="text-cuerpo text-tinta-media">
          {mensaje}
        </p>
        {children}
        {pedirMotivo && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-motivo`} className="text-cuerpo font-bold">
              {pedirMotivo === "opcional" ? "Motivo (opcional)" : "Motivo"}
            </label>
            <textarea
              id={`${id}-motivo`}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              rows={3}
              aria-invalid={intento && faltaMotivo}
              aria-describedby={`${id}-ayuda`}
              className={cn(
                "w-full rounded-boton-m border-[1.5px] bg-tarjeta p-3 text-cuerpo",
                intento && faltaMotivo ? "border-peligro" : "border-borde-campo focus:border-marca",
              )}
            />
            <p
              id={`${id}-ayuda`}
              className={cn("text-minimo", intento && faltaMotivo ? "font-bold text-peligro-texto" : "text-tinta-suave")}
            >
              {intento && faltaMotivo ? "Escribí el motivo para seguir." : "Queda guardado en el historial."}
            </p>
          </div>
        )}
        <div className="flex flex-wrap-reverse gap-2.5">
          <Button variante="outline" className="flex-1 basis-36" onClick={onCancelar} disabled={procesando}>
            Cancelar
          </Button>
          <Button variante="peligro" className="flex-1 basis-36" onClick={confirmar} procesando={procesando}>
            {textoConfirmar}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
