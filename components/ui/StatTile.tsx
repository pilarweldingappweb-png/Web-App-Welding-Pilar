import type { ReactNode } from "react";
import Link from "next/link";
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
  /** Si está, el recuadro entero se puede tocar (por ejemplo, "Llenos" abre Tubos filtrado). */
  href?: string;
  /** Rediseño 15/12: franja de color arriba según el estado que cuenta. */
  tono?: "info" | "ok" | "alerta" | "retiro" | "marca";
};

const FRANJA = {
  info: "border-t-info",
  ok: "border-t-ok",
  alerta: "border-t-alerta",
  retiro: "border-t-retiro",
  marca: "border-t-marca-oscuro",
} as const;

/** Cifra + etiqueta (§5.4). */
export function StatTile({
  cifra,
  etiqueta,
  detalle,
  oscuro = false,
  orden = "abajo",
  className,
  href,
  tono,
}: StatTileProps) {
  const textoEtiqueta = (
    <span
      className={cn(
        // Interlineado justo: una etiqueta de dos renglones ("Recarga y prueba") no agranda tanto el recuadro.
        // Las palabras se parten solo si no entran, y con guion ("Clien-tes"), nunca a mitad sin aviso.
        // En el Inicio, debajo de 360 px los recuadros pasan a 2 × 2 y ni eso hace falta.
        "block text-minimo leading-tight font-normal hyphens-auto [overflow-wrap:break-word]",
        oscuro ? "text-sobre-oscuro-suave" : "text-tinta-suave",
      )}
    >
      {etiqueta}
    </span>
  );
  const clases = cn(
    "flex min-w-0 flex-col gap-1 rounded-boton-m p-3",
    oscuro
      ? "superficie-oscura bg-marca-oscuro text-blanco"
      : cn("border border-borde shadow-tarjeta bg-tarjeta text-tinta", tono && cn("border-t-4", FRANJA[tono])),
    href && (oscuro ? "hover:brightness-110" : "hover:bg-hover"),
    className,
  );
  const contenido = (
    <>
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
    </>
  );
  if (href) {
    return (
      <Link href={href} className={clases}>
        {contenido}
      </Link>
    );
  }
  return <div className={clases}>{contenido}</div>;
}
