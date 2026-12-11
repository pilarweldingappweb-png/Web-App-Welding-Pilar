import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type StatTileProps = {
  cifra: ReactNode;
  etiqueta: string;
  /** Bajada opcional debajo de la cifra ("Saliste con 8"). */
  detalle?: string;
  /** Variante oscura para la principal. */
  oscuro?: boolean;
  /** `arriba`: etiqueta sobre la cifra (compu, camión). `abajo`: cifra y después etiqueta (Inicio celu). */
  orden?: "arriba" | "abajo";
  className?: string;
};

/** Cifra + etiqueta (§5.4). */
export function StatTile({
  cifra,
  etiqueta,
  detalle,
  oscuro = false,
  orden = "abajo",
  className,
}: StatTileProps) {
  const textoEtiqueta = (
    <span
      className={cn(
        "block text-minimo font-normal",
        oscuro ? "text-sobre-oscuro-suave" : "text-tinta-suave",
      )}
    >
      {etiqueta}
    </span>
  );
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1 rounded-boton-m p-3",
        oscuro
          ? "superficie-oscura bg-marca-oscuro text-blanco"
          : "border-[1.5px] border-borde bg-tarjeta text-tinta",
        className,
      )}
    >
      {orden === "arriba" && textoEtiqueta}
      <span className="cifra block text-cifra">{cifra}</span>
      {orden === "abajo" && textoEtiqueta}
      {detalle && (
        <span
          className={cn(
            "block text-minimo",
            oscuro ? "text-sobre-oscuro-suave" : "text-tinta-suave",
          )}
        >
          {detalle}
        </span>
      )}
    </div>
  );
}
