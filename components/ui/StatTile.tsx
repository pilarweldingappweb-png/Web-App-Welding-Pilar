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
  /** Rediseño 15/12: punto de color junto a la etiqueta según el estado que cuenta. */
  tono?: "info" | "ok" | "alerta" | "retiro" | "marca";
};

const PUNTO = {
  info: "bg-info",
  ok: "bg-ok",
  alerta: "bg-alerta",
  retiro: "bg-retiro",
  marca: "bg-marca-oscuro",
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
      {tono && <span aria-hidden className={cn("mr-1.5 inline-block size-2.5 rounded-full align-[0.05em]", PUNTO[tono])} />}
      {etiqueta}
    </span>
  );
  const clases = cn(
    "flex min-w-0 flex-col gap-1 rounded-boton-m p-3",
    oscuro
      ? "superficie-oscura bg-marca-oscuro text-blanco"
      : "border border-divisor bg-tarjeta text-tinta",
    href && (oscuro ? "hover:brightness-110 active:brightness-110" : "hover:bg-hover active:bg-hover"),
    className,
  );
  const contenido = (
    <>
      {orden === "arriba" && textoEtiqueta}
      {/* Compu: cifras de 36–40 px (rediseño 18/12), sin pasarse del recuadro en pantallas más chicas. */}
      <span className={cn("cifra block text-cifra compu:text-[clamp(1.75rem,2.7vw,2.5rem)]", !oscuro && "text-marca-oscuro")}>{cifra}</span>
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
      <Link href={href} className={cn(clases, "tarjeta-tocable")}>
        {contenido}
      </Link>
    );
  }
  return <div className={clases}>{contenido}</div>;
}
