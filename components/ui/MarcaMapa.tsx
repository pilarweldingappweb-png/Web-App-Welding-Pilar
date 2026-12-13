import { cn } from "@/lib/cn";
import type { FormaPunto, PruebaPunto } from "./mapa-tipos";

/**
 * Las mismas marcas del mapa en el pin, la leyenda, las filas y la tarjeta (Tarea 2):
 * color + forma = alquiler; anillo + "!" = prueba hidráulica por vencer (ámbar) o vencida (rojo).
 */
export function clasesPin({
  forma,
  prueba,
  elegido,
  numero,
  hecha,
  mapa,
}: {
  forma: Exclude<FormaPunto, "yo">;
  prueba?: PruebaPunto;
  elegido?: boolean;
  numero?: boolean;
  hecha?: boolean;
  mapa?: boolean;
}): string {
  return cn(
    "pin",
    mapa ? "pin-mapa" : "pin-chico",
    forma === "circulo" && "pin-circulo",
    forma === "cuadrado" && "pin-cuadrado",
    hecha && "pin-hecha",
    numero && "pin-numero",
    elegido && "pin-elegido",
    prueba === "por_vencer" && "pin-prueba",
    prueba === "vencida" && "pin-vencida",
  );
}

/** HTML del pin para Leaflet (divIcon no acepta componentes). */
export function htmlPin(p: { forma: Exclude<FormaPunto, "yo">; prueba?: PruebaPunto; elegido?: boolean; numero?: number; hecha?: boolean }): string {
  const clase = clasesPin({ ...p, numero: p.numero !== undefined, mapa: true });
  const badge = p.prueba ? '<span class="pin-badge">!</span>' : "";
  return `<span class="${clase}">${p.numero ?? ""}${badge}</span>`;
}

/** Marca chica para leyenda, filas y tarjeta. Siempre va con la palabra al lado. */
export function MarcaMapa({ forma, prueba, className }: { forma: Exclude<FormaPunto, "yo">; prueba?: PruebaPunto; className?: string }) {
  return (
    <span aria-hidden className={cn(clasesPin({ forma, prueba }), className)}>
      {prueba && <span className="pin-badge">!</span>}
    </span>
  );
}

/** Solo el "!" de la prueba (leyenda y textos de prueba): ámbar por vencer, rojo vencida. */
export function MarcaPrueba({ prueba }: { prueba: Exclude<PruebaPunto, null> }) {
  return (
    <span aria-hidden className={cn("pin-badge pin-badge-suelto", prueba === "vencida" && "pin-badge-vencida")}>
      !
    </span>
  );
}

export const TEXTO_ALQUILER = {
  circulo: "Sin alquiler",
  cuadrado: "Paga alquiler",
} as const;
export const TEXTO_PRUEBA = {
  por_vencer: "Prueba por vencer",
  vencida: "Prueba vencida",
} as const;

/** Leyenda del mapa: las tres marcas con su palabra. */
export function LeyendaMapa({ className }: { className?: string }) {
  return (
    <ul aria-label="Qué quiere decir cada marca" className={cn("flex flex-wrap gap-x-5 gap-y-2 text-secundario text-tinta-media", className)}>
      <li className="flex items-center gap-2">
        <MarcaMapa forma="circulo" />
        {TEXTO_ALQUILER.circulo}
      </li>
      <li className="flex items-center gap-2">
        <MarcaMapa forma="cuadrado" />
        {TEXTO_ALQUILER.cuadrado}
      </li>
      <li className="flex items-center gap-2">
        <MarcaPrueba prueba="por_vencer" />
        {TEXTO_PRUEBA.por_vencer}
      </li>
      <li className="flex items-center gap-2">
        <MarcaPrueba prueba="vencida" />
        {TEXTO_PRUEBA.vencida}
      </li>
    </ul>
  );
}
