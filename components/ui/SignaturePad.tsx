"use client";

import { observarTamano } from "@/lib/observar-tamano";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import SignaturePadLib from "signature_pad";
import { Eraser } from "lucide-react";
import { LinkTextButton } from "./LinkText";
import { cn } from "@/lib/cn";

export type SignaturePadHandle = {
  /** PNG en base64 o `null` si no firmó. */
  aPng: () => string | null;
  borrar: () => void;
};

type SignaturePadProps = {
  ref?: Ref<SignaturePadHandle>;
  /** Avisa cuando pasa de vacío a firmado y viceversa. */
  onCambio?: (firmado: boolean) => void;
  className?: string;
  /** Clases del lienzo (alto). Por defecto, 224 px. */
  claseLienzo?: string;
};

/**
 * Firma en pantalla con `signature_pad` (§5.4 y §8.7).
 * Se redimensiona sin perder el trazo, para no borrar la firma si gira el celu.
 */
export function SignaturePad({ ref, onCambio, className, claseLienzo }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<SignaturePadLib | null>(null);
  const [firmado, setFirmado] = useState(false);
  const onCambioRef = useRef(onCambio);
  useEffect(() => {
    onCambioRef.current = onCambio;
  }, [onCambio]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const tinta = getComputedStyle(document.documentElement).getPropertyValue("--color-tinta").trim();
    const pad = new SignaturePadLib(canvas, {
      penColor: tinta || "black",
      minWidth: 1.2,
      maxWidth: 3.2,
    });
    padRef.current = pad;

    const avisar = () => {
      const lleno = !pad.isEmpty();
      setFirmado(lleno);
      onCambioRef.current?.(lleno);
    };
    pad.addEventListener("endStroke", avisar);

    const ajustar = () => {
      const datos = pad.toData();
      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      canvas.width = canvas.offsetWidth * ratio;
      canvas.height = canvas.offsetHeight * ratio;
      canvas.getContext("2d")?.scale(ratio, ratio);
      pad.clear();
      pad.fromData(datos);
    };
    ajustar();
    const dejarDeObservar = observarTamano(canvas, ajustar);

    return () => {
      dejarDeObservar();
      pad.removeEventListener("endStroke", avisar);
      pad.off();
      padRef.current = null;
    };
  }, []);

  function borrar() {
    padRef.current?.clear();
    setFirmado(false);
    onCambio?.(false);
  }

  useImperativeHandle(ref, () => ({
    aPng: () => (padRef.current && !padRef.current.isEmpty() ? padRef.current.toDataURL("image/png") : null),
    borrar,
  }));

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="relative overflow-hidden rounded-tarjeta border border-divisor bg-tarjeta">
        <canvas
          ref={canvasRef}
          aria-label="Espacio para firmar con el dedo"
          className={cn("block h-56 w-full touch-none", claseLienzo)}
        />
        {!firmado && (
          <span className="pointer-events-none absolute inset-x-0 bottom-6 mx-6 border-t-[1.5px] border-dashed border-borde pt-1.5 text-center text-minimo text-tinta-suave">
            Firmá acá con el dedo
          </span>
        )}
      </div>
      <div className="flex justify-end">
        {/* Sin firma no se ve (parecía tocable y no hacía nada); el lugar queda para que la pantalla no salte. */}
        <LinkTextButton icono={<Eraser aria-hidden />} onClick={borrar} disabled={!firmado} aria-hidden={!firmado} className={firmado ? undefined : "invisible"}>
          Borrar y firmar de nuevo
        </LinkTextButton>
      </div>
    </div>
  );
}
