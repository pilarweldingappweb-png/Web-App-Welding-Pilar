import { formatInTimeZone } from "date-fns-tz";
import { diasEntre, ZONA_AR } from "@/lib/fechas";
import { cn } from "@/lib/cn";

/**
 * Sello circular punteado "P.H. 03·28" con el mes y año en que vence la prueba hidráulica (§5.4).
 */
/** `claro`: sobre tarjeta clara (ui.png, un solo bloque marino por pantalla). */
export function PhStamp({ vence, className, claro = false }: { vence: Date; className?: string; claro?: boolean }) {
  const mes = formatInTimeZone(vence, ZONA_AR, "MM");
  const anio = formatInTimeZone(vence, ZONA_AR, "yy");
  return (
    <div
      role="img"
      aria-label={`Prueba hidráulica vence ${mes}/${anio}`}
      className={cn(
        "flex size-24 shrink-0 -rotate-6 flex-col items-center justify-center rounded-full",
        "border-[2.5px] border-dashed border-current", claro ? "text-marca-oscuro" : "text-blanco/85",
        className,
      )}
    >
      <span className="codigo text-minimo font-bold tracking-widest">P.H.</span>
      <span className="codigo text-h2 font-extrabold">
        {mes}·{anio}
      </span>
    </div>
  );
}

type PlazoBarProps = {
  ultima: Date;
  vence: Date;
  hoy: Date;
  /** Días de aviso antes del vencimiento (configuración, 60 por defecto). */
  avisoDias?: number;
  className?: string;
  claro?: boolean;
};

/** Barra de plazo consumido de la prueba hidráulica. Verde, ámbar si está por vencer, roja si venció. */
export function PlazoBar({ ultima, vence, hoy, avisoDias = 60, className, claro = false }: PlazoBarProps) {
  const total = Math.max(1, diasEntre(ultima, vence));
  const usados = Math.min(total, Math.max(0, diasEntre(ultima, hoy)));
  const faltan = diasEntre(hoy, vence);
  const color = faltan < 0 ? "bg-peligro" : faltan <= avisoDias ? "bg-alerta" : "bg-ok";
  return (
    <div
      role="meter"
      aria-label="Plazo de la prueba hidráulica consumido"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={usados}
      aria-valuetext={faltan < 0 ? "Vencida" : `Faltan ${faltan} días`}
      className={cn("h-2.5 w-full overflow-hidden rounded-full", claro ? "bg-divisor" : "bg-blanco/15", className)}
    >
      <div className={cn("h-full rounded-full", color)} style={{ width: `${(usados / total) * 100}%` }} />
    </div>
  );
}
