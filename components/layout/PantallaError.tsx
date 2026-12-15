"use client";

import { useEffect } from "react";
import Link from "next/link";
import { CloudAlert, House, RotateCw } from "lucide-react";
import { claseBoton } from "@/components/ui/Button";
import { reportarError } from "@/lib/registro-errores";
import { esErrorDeCarga, hayVersionNueva, recargarSiHayVersionNueva } from "@/lib/version-vieja";

/**
 * Red de seguridad para cualquier error que se escape (Tarea 1): en castellano, sin detalles técnicos,
 * con "Reintentar" y "Ir al inicio". El error se guarda en `errores_app`.
 */
export function PantallaError({ error, reintentar, origen, pantallaCompleta = false }: { error: unknown; reintentar: () => void; origen: string; pantallaCompleta?: boolean }) {
  const deCarga = esErrorDeCarga(error);
  useEffect(() => {
    reportarError(error, origen);
    // Versión vieja abierta: si el servidor confirma que hay otra, se recarga sola y trae la nueva.
    if (deCarga) void recargarSiHayVersionNueva();
  }, [error, origen, deCarga]);

  return (
    <div role="alert" className={pantallaCompleta ? "mx-auto flex min-h-dvh max-w-[30rem] flex-col justify-center gap-5 px-5 py-10" : "flex flex-col gap-5 py-8 compu:max-w-[30rem]"}>
      <span className="flex size-16 items-center justify-center rounded-full bg-alerta-bg text-alerta-texto">
        <CloudAlert aria-hidden className="size-8" strokeWidth={2.2} />
      </span>
      <h1 className="text-display">Algo no anduvo</h1>
      <p className="text-cuerpo-l text-tinta-media">No se perdió nada de lo que cargaste.</p>
      <button
        type="button"
        // Con una versión vieja, "Reintentar" sin recargar vuelve a fallar: recarga la página.
        onClick={
          deCarga
            ? async () => {
                if (await hayVersionNueva()) window.location.reload();
                else reintentar();
              }
            : reintentar
        }
        className={claseBoton({ tamanio: "L", ancho: true })}
      >
        <RotateCw aria-hidden />
        Reintentar
      </button>
      <Link href="/" className={claseBoton({ variante: "outline", tamanio: "L", ancho: true })}>
        <House aria-hidden />
        Ir al inicio
      </Link>
    </div>
  );
}
