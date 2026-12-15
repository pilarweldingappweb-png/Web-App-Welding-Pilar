import { CircleCheck } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { fechaCorta, hora } from "@/lib/fechas";

export type ErrorApp = { id: string; created_at: string; ruta: string; mensaje: string; stack: string | null };

/**
 * Últimos errores de la app (Tarea 1), al final de Configuración y solo para el dueño (RLS de `errores_app`).
 * Sirve para pasárselos a quien mantenga el sistema: el detalle técnico va plegado.
 */
export function ErroresApp({ errores }: { errores: ErrorApp[] }) {
  return (
    <Card className="flex flex-col gap-4 compu:col-span-2">
      <section aria-labelledby="errores-app" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="errores-app" className="text-h2">
            Errores de la app
          </h2>
          <p className="text-secundario text-tinta-media">Los últimos 20. Si ves alguno, mandale una captura de esta lista a quien te arma el sistema.</p>
        </div>
        {errores.length === 0 ? (
          <p className="flex items-center gap-2 text-cuerpo font-bold text-ok-texto">
            <CircleCheck aria-hidden className="size-5.5" />
            No hubo errores.
          </p>
        ) : (
          // Plegada: es para quien mantiene el sistema y con 20 errores tapaba media Configuración.
          <details>
            <summary className="inline-flex min-h-12 cursor-pointer items-center gap-2 text-cuerpo font-bold underline decoration-2 underline-offset-4">
              {errores.length === 1 ? "Ver el error" : `Ver los ${errores.length} errores`}
            </summary>
          <ul className="flex flex-col divide-y divide-divisor" aria-label="Últimos errores">
            {errores.map((e) => {
              const f = new Date(e.created_at);
              return (
                <li key={e.id} className="flex flex-col gap-1 py-2.5">
                  <span className="text-secundario text-tinta-media">
                    <span className="cifra">
                      {fechaCorta(f)} {hora(f)}
                    </span>{" "}
                    · {e.ruta}
                  </span>
                  <details>
                    <summary className="min-h-12 cursor-pointer py-2 text-cuerpo font-bold [overflow-wrap:anywhere]">{e.mensaje.split("\n")[0]!.slice(0, 160)}</summary>
                    <pre className="codigo overflow-x-auto rounded-boton-s bg-hover p-3 text-minimo whitespace-pre-wrap [overflow-wrap:anywhere]">{e.stack ?? e.mensaje}</pre>
                  </details>
                </li>
              );
            })}
          </ul>
          </details>
        )}
      </section>
    </Card>
  );
}
