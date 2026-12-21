import { ArrowLeft, House, MapPin, RotateCw } from "lucide-react";
import { cn } from "@/lib/cn";

const PASOS = [
  { clave: "galpon", texto: "Galpón", Icono: House },
  { clave: "cliente", texto: "En cliente", Icono: MapPin },
  { clave: "vuelve", texto: "Vuelve vacío", Icono: ArrowLeft },
  { clave: "recarga", texto: "Recarga", Icono: RotateCw },
] as const;

export type PasoRonda = (typeof PASOS)[number]["clave"];

/** Los 4 pasos de la ronda del tubo con el actual resaltado (§5.4). */
export function RondaSteps({ actual, className }: { actual: PasoRonda; className?: string }) {
  return (
    // La línea que une los pasos va en el contenedor: dentro de la <ol> solo puede haber <li> (WCAG 1.3.1).
    <div className={cn("relative", className)}>
      <span aria-hidden className="absolute top-6 right-[12.5%] left-[12.5%] h-0.5 bg-borde" />
    <ol className="relative grid grid-cols-4">
      {PASOS.map(({ clave, texto, Icono }) => {
        const esActual = clave === actual;
        return (
          <li
            key={clave}
            aria-current={esActual ? "step" : undefined}
            className="relative flex flex-col items-center gap-1.5 px-0.5 text-center"
          >
            <span
              className={cn(
                "flex size-12 items-center justify-center rounded-full border-[1.5px]",
                esActual
                  ? // Marino y no naranja: el naranja queda para la única acción de la pantalla (ui.png, regla 1).
                  "border-marca-oscuro bg-marca-oscuro text-blanco ring-6 ring-seleccion"
                  : "border-borde bg-hover text-tinta-media",
              )}
            >
              <Icono aria-hidden className="size-5.5" strokeWidth={2.2} />
            </span>
            <span
              className={cn(
                "text-minimo leading-tight",
                esActual ? "font-extrabold text-tinta" : "text-tinta-suave",
              )}
            >
              {texto}
            </span>
          </li>
        );
      })}
    </ol>
    </div>
  );
}
