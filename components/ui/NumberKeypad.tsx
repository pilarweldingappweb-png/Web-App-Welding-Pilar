"use client";

import { Delete } from "lucide-react";
import { cn } from "@/lib/cn";

type NumberKeypadProps = {
  onDigito: (digito: string) => void;
  onBorrar: () => void;
  /** Tecla opcional abajo a la izquierda (por ejemplo, "," para importes). */
  teclaExtra?: { texto: string; etiqueta: string; onPulsar: () => void };
  deshabilitado?: boolean;
  className?: string;
};

const DIGITOS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

const claseTecla =
  "flex h-18 items-center justify-center rounded-boton-l border-[1.5px] border-borde bg-tarjeta " +
  "text-[1.75rem] font-extrabold text-tinta transition-[transform,background-color] duration-75 " +
  "hover:bg-hover active:translate-y-0.5 active:bg-hover disabled:opacity-55";

/** Teclado numérico 3×4 con teclas de 72 px y borrar (§5.4). */
export function NumberKeypad({
  onDigito,
  onBorrar,
  teclaExtra,
  deshabilitado = false,
  className,
}: NumberKeypadProps) {
  return (
    <div className={cn("grid grid-cols-3 gap-2.5", className)}>
      {DIGITOS.map((d) => (
        <button
          key={d}
          type="button"
          disabled={deshabilitado}
          onClick={() => onDigito(d)}
          className={claseTecla}
        >
          <span className="codigo">{d}</span>
        </button>
      ))}
      {teclaExtra ? (
        <button
          type="button"
          disabled={deshabilitado}
          aria-label={teclaExtra.etiqueta}
          onClick={teclaExtra.onPulsar}
          className={claseTecla}
        >
          {teclaExtra.texto}
        </button>
      ) : (
        <span aria-hidden />
      )}
      <button type="button" disabled={deshabilitado} onClick={() => onDigito("0")} className={claseTecla}>
        <span className="codigo">0</span>
      </button>
      <button
        type="button"
        disabled={deshabilitado}
        aria-label="Borrar"
        onClick={onBorrar}
        className={claseTecla}
      >
        <Delete aria-hidden className="size-8" strokeWidth={2.2} />
      </button>
    </div>
  );
}

/** Los 4 puntos de la clave (§9.1). */
export function PinDots({ cantidad, total = 4 }: { cantidad: number; total?: number }) {
  return (
    <div
      role="status"
      aria-label={`${cantidad} de ${total} números`}
      className="flex justify-center gap-5"
    >
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            "size-5 rounded-full border-2 border-tinta",
            i < cantidad ? "bg-tinta" : "bg-transparent",
          )}
        />
      ))}
    </div>
  );
}
