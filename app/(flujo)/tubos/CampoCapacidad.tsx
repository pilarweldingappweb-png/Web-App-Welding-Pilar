"use client";

import { useId } from "react";
import { claseOpcion } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { cn } from "@/lib/cn";

/** Cuántos m³ (o kg) tiene un tubo. Se contesta en cada uno: el número o "No sé" (Rubén, 23/12). */
export function CampoCapacidad({
  unidad,
  codigo,
  valor,
  noSabe,
  error,
  onCambiar,
}: {
  unidad: "kg" | "m³";
  /** En una lista de varios, de qué tubo es (para el lector de pantalla). */
  codigo?: string;
  valor: string;
  noSabe: boolean;
  error?: string;
  onCambiar: (valor: string, noSabe: boolean) => void;
}) {
  const id = useId();
  const pregunta = `¿Cuántos ${unidad} tiene?`;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-end gap-2.5">
        <Campo
          etiqueta={pregunta}
          aria-label={codigo ? `${pregunta} ${codigo}` : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? id : undefined}
          inputMode="decimal"
          placeholder={unidad === "kg" ? "25" : "6"}
          value={valor}
          onChange={(e) => onCambiar(e.target.value, false)}
          className={cn("min-w-0 flex-1", error && "[&_input]:border-peligro")}
        />
        <button
          type="button"
          aria-pressed={noSabe}
          aria-label={codigo ? `No sé ${codigo}` : undefined}
          onClick={() => onCambiar("", !noSabe)}
          className={cn(claseOpcion(noSabe), "shrink-0")}
        >
          No sé
        </button>
      </div>
      {error && (
        <p id={id} role="alert" className="text-secundario font-bold text-peligro-texto">
          {error}
        </p>
      )}
    </div>
  );
}
