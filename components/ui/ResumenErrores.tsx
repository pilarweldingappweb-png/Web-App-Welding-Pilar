"use client";

import { useEffect, useRef } from "react";
import { CircleAlert } from "lucide-react";

type Error = { campo: string; texto: string };

/**
 * Resumen de errores (benchmarking UX 3.1, GOV.UK): con 2 errores o más, arriba del formulario, cada uno con un
 * link que lleva al campo. Recibe el foco al aparecer para que el lector de pantalla lo lea.
 */
export function ResumenErrores({ errores, intento }: { errores: Error[]; intento: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (errores.length >= 2) ref.current?.focus();
    // Solo al volver a intentar guardar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intento]);
  if (errores.length < 2) return null;
  return (
    <div ref={ref} tabIndex={-1} role="alert" aria-labelledby="resumen-errores" className="flex flex-col gap-2 rounded-tarjeta border-2 border-peligro bg-peligro-bg p-4 text-peligro-texto">
      <p id="resumen-errores" className="flex items-center gap-2 text-cuerpo-l font-bold">
        <CircleAlert aria-hidden className="size-6 shrink-0" />
        Falta corregir {errores.length} cosas
      </p>
      <ul className="flex flex-col">
        {errores.map((e) => (
          <li key={e.campo}>
            <a
              href={`#${e.campo}`}
              onClick={(ev) => {
                ev.preventDefault();
                const campo = document.getElementsByName(e.campo)[0];
                if (campo instanceof HTMLElement) {
                  campo.closest("details")?.setAttribute("open", "");
                  campo.focus();
                }
              }}
              className="inline-flex min-h-12 items-center text-cuerpo font-bold underline underline-offset-4"
            >
              {e.texto}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
