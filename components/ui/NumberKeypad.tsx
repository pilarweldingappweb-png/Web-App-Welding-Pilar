"use client";

import { Delete } from "lucide-react";
import { cn } from "@/lib/cn";

type NumberKeypadProps = {
  onDigito: (digito: string) => void;
  onBorrar: () => void;
  /** Tecla opcional abajo a la izquierda (por ejemplo, "," para importes). */
  teclaExtra?: { texto: string; etiqueta: string; onPulsar: () => void };
  deshabilitado?: boolean;
  /** Teclas de 56 px en vez de 72 (dentro de una hoja, para que entre el botón de abajo). */
  compacto?: boolean;
  /** Teclas redondas y separadas, como el teclado del teléfono (pantalla de la clave, rediseño 15/12). */
  redondo?: boolean;
  className?: string;
};

const DIGITOS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

const claseTecla =
  // En pantallas bajas, teclas más bajas (siempre 48 px o más): el teclado entero entra sin scroll (QA 14/12).
  "flex h-18 [@media(max-height:760px)]:h-14 [@media(max-height:600px)]:h-12 items-center justify-center rounded-boton-l border border-borde shadow-tarjeta bg-tarjeta " +
  "text-[1.75rem] font-extrabold text-tinta transition-[transform,background-color] duration-75 " +
  "hover:bg-hover active:translate-y-0.5 active:bg-hover disabled:opacity-55";

/** Teclado numérico 3×4 con teclas de 72 px y borrar (§5.4). */
export function NumberKeypad({
  onDigito,
  onBorrar,
  teclaExtra,
  deshabilitado = false,
  compacto = false,
  redondo = false,
  className,
}: NumberKeypadProps) {
  // Teclado redondo (clave): las teclas llenan el ancho, con tope, y se achican solo en pantallas muy bajas.
  // Antes medían 60 px fijos en el iPhone (barra de Safari = pantalla "baja") y quedaban chicas y separadas (QA 15/12).
  const clase = redondo
    ? "flex aspect-square w-full max-w-[5.25rem] items-center justify-center rounded-full border border-blanco/15 bg-blanco/10 " +
      "text-[2rem] font-extrabold text-blanco transition-[transform,background-color] duration-75 " +
      "hover:bg-blanco/20 active:translate-y-0.5 active:bg-blanco/25 disabled:opacity-55 " +
      "[@media(max-height:700px)]:max-w-[4.5rem] [@media(max-height:600px)]:max-w-[3.75rem] [@media(max-height:600px)]:text-[1.625rem]"
    : compacto
      ? claseTecla.replace("h-18 ", "h-14 ")
      : claseTecla;
  return (
    <div
      className={cn(
        "grid grid-cols-3",
        redondo
          ? "mx-auto w-full max-w-[18.5rem] justify-items-center gap-x-5 gap-y-3 [@media(max-height:700px)]:max-w-[16rem] [@media(max-height:700px)]:gap-y-2"
          : "gap-2.5 [@media(max-height:600px)]:gap-2",
        className,
      )}
    >
      {DIGITOS.map((d) => (
        <button
          key={d}
          type="button"
          disabled={deshabilitado}
          onClick={() => onDigito(d)}
          className={clase}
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
          className={clase}
        >
          {teclaExtra.texto}
        </button>
      ) : (
        <span aria-hidden />
      )}
      <button type="button" disabled={deshabilitado} onClick={() => onDigito("0")} className={clase}>
        <span className="codigo">0</span>
      </button>
      <button
        type="button"
        disabled={deshabilitado}
        aria-label="Borrar"
        onClick={onBorrar}
        className={clase}
      >
        <Delete aria-hidden className="size-8" strokeWidth={2.2} />
      </button>
    </div>
  );
}

/** Los 4 puntos de la clave (§9.1). */
export function PinDots({ cantidad, total = 4, claro = false }: { cantidad: number; total?: number; claro?: boolean }) {
  return (
    <div
      role="status"
      aria-label={`${cantidad} de ${total} números`}
      className="flex justify-center gap-4"
    >
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            "size-4.5 rounded-full border-2 transition-colors duration-100",
            claro ? "border-blanco" : "border-marca-oscuro",
            i < cantidad ? (claro ? "bg-blanco" : "bg-marca-oscuro") : "bg-transparent",
          )}
        />
      ))}
    </div>
  );
}
