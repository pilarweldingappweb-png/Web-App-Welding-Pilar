import { cn } from "@/lib/cn";

/** Barra de N segmentos de 6 px (naranja hechos, divisor pendientes) + "Paso 2 de 4". */
export function ProgressSteps({ paso, total, className }: { paso: number; total: number; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <p className="text-secundario font-bold text-tinta-suave">
        Paso {paso} de {total}
      </p>
      <div aria-hidden className="flex gap-1.5">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cn("h-1.5 flex-1 rounded-full transition-colors duration-200 motion-reduce:transition-none", i < paso ? "bg-accion" : "bg-divisor")}
          />
        ))}
      </div>
    </div>
  );
}
