import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { BotonReintentar } from "./BotonReintentar";

export const metadata: Metadata = { title: "Sin conexión" };

/** Pantalla que muestra el service worker si no hay señal al abrir la app (§11). */
export default function SinConexion() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[30rem] flex-col justify-center gap-5 px-5 py-10">
      <span className="flex size-16 items-center justify-center rounded-full bg-alerta-bg text-alerta-texto">
        <WifiOff aria-hidden className="size-8" strokeWidth={2.2} />
      </span>
      <h1 className="text-display">Sin conexión.</h1>
      <p className="text-cuerpo-l text-tinta-media">
        No hay señal en este momento. Lo que cargaste no se perdió: tocá Reintentar cuando vuelva la señal.
      </p>
      <BotonReintentar />
    </main>
  );
}
