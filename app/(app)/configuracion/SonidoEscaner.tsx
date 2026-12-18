"use client";

import { useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { guardarSonido, sonidoPrendido } from "@/lib/sonido";

const oyentes = new Set<() => void>();
const suscribir = (avisar: () => void) => {
  oyentes.add(avisar);
  return () => oyentes.delete(avisar);
};

/** Bip al leer un código (benchmarking UX 1.1): se guarda en este celu. La vibración queda siempre. */
export function SonidoEscaner() {
  const prendido = useSyncExternalStore(suscribir, sonidoPrendido, () => true);
  const { mostrar } = useToast();
  return (
    <section aria-labelledby="este-celu" className="flex flex-col gap-2">
      <h2 id="este-celu" className="text-h2">
        <span className="compu:hidden">En este celu</span>
        <span className="hidden compu:inline">En esta computadora</span>
      </h2>
      <button
        type="button"
        role="switch"
        aria-checked={prendido}
        onClick={() => {
          guardarSonido(!prendido);
          oyentes.forEach((o) => o());
          mostrar(prendido ? "Sonido del escáner apagado" : "Sonido del escáner prendido");
        }}
        className="flex min-h-16 items-center gap-3 rounded-tarjeta border border-divisor bg-tarjeta px-4 py-2 text-left hover:bg-hover"
      >
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-info-bg text-info [&_svg]:size-5">
          {prendido ? <Volume2 /> : <VolumeX />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-cuerpo-l font-bold">Sonido al escanear</span>
          <span className="block text-secundario text-tinta-media">Un bip cuando lee la etiqueta. Vibra siempre.</span>
        </span>
        <span
          aria-hidden
          className={cn("relative h-8 w-14 shrink-0 rounded-full transition-colors motion-reduce:transition-none", prendido ? "bg-ok" : "bg-borde")}
        >
          <span className={cn("absolute top-1 size-6 rounded-full bg-blanco transition-[left] motion-reduce:transition-none", prendido ? "left-7" : "left-1")} />
        </span>
      </button>
    </section>
  );
}
