import { addDays } from "date-fns";
import { diasEntre, fechaCorta } from "@/lib/fechas";
import { cn } from "@/lib/cn";

type DaysBarProps = {
  /** Fecha de entrega (inicio de la estadía). */
  entrega: Date;
  /** Hoy (o la fecha de retiro). */
  hoy: Date;
  /** Días por mes de alquiler (configuración, 30 por defecto). */
  periodo?: number;
  /** Oculta la leyenda (tablas angostas que ya muestran los días en otra columna). */
  sinLeyenda?: boolean;
  className?: string;
};

function textoMeses(meses: number): string {
  if (meses === 0) return "sin meses cumplidos";
  return meses === 1 ? "1 mes cumplido" : `${meses} meses cumplidos`;
}

/**
 * Avance hacia el próximo mes de alquiler (0 a 30 días) (§5.4).
 * Verde hasta el día 20 del período, ámbar del 21 al 30. La leyenda lo dice en palabras.
 */
export function DaysBar({ entrega, hoy, periodo = 30, sinLeyenda = false, className }: DaysBarProps) {
  const dias = Math.max(0, diasEntre(entrega, hoy));
  const meses = Math.floor(dias / periodo);
  const enPeriodo = dias - meses * periodo;
  const proximo = addDays(entrega, periodo * (meses + 1));
  const avance = (enPeriodo / periodo) * 100;
  const atencion = enPeriodo > Math.round((periodo * 2) / 3);

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div
        role="meter"
        aria-label="Avance hacia el próximo mes de alquiler"
        aria-valuemin={0}
        aria-valuemax={periodo}
        aria-valuenow={enPeriodo}
        aria-valuetext={`Día ${enPeriodo} de ${periodo}`}
        className="h-2.5 w-full overflow-hidden rounded-full bg-divisor"
      >
        <div
          className={cn("h-full rounded-full", atencion ? "bg-alerta" : "bg-ok")}
          style={{ width: `${avance}%` }}
        />
      </div>
      {!sinLeyenda && (
        <p className="text-minimo text-tinta-suave">
          Día {dias} · {textoMeses(meses)} · el próximo se cumple el {fechaCorta(proximo).slice(0, 5)}
        </p>
      )}
    </div>
  );
}
