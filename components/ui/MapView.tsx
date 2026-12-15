"use client";

import { Component, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { MapPinOff, RotateCw } from "lucide-react";
import { reportarError } from "@/lib/registro-errores";
import { cn } from "@/lib/cn";
import { Skeleton } from "./Skeleton";
import type { MapViewProps } from "./mapa-tipos";

export type { MapViewProps, PuntoMapa, FormaPunto, PruebaPunto } from "./mapa-tipos";

// Leaflet usa `window`: se carga solo en el navegador.
const MapaLeaflet = dynamic(() => import("./MapaLeaflet"), {
  ssr: false,
  // Mientras baja el mapa: un texto, no un recuadro gris mudo.
  loading: () => (
    <div role="status" className="flex size-full items-center justify-center bg-mapa">
      <Skeleton className="absolute inset-0 rounded-none bg-mapa" />
      <span className="relative rounded-full bg-tarjeta px-4 py-2 text-secundario font-bold text-tinta-media">Cargando el mapa…</span>
    </div>
  ),
});

/** Si el mapa falla, se ve un aviso con "Reintentar" y el resto de la pantalla sigue andando (Tarea 1). */
class LimiteMapa extends Component<{ children: ReactNode; onReintentar: () => void }, { fallo: boolean }> {
  state = { fallo: false };

  static getDerivedStateFromError() {
    return { fallo: true };
  }

  componentDidCatch(error: unknown) {
    reportarError(error, "mapa");
  }

  render() {
    if (!this.state.fallo) return this.props.children;
    return (
      <div role="alert" className="flex size-full flex-col items-center justify-center gap-3 bg-mapa p-5 text-center">
        <MapPinOff aria-hidden className="size-8 text-tinta-media" strokeWidth={2.2} />
        <p className="text-cuerpo-l font-bold">No se pudo cargar el mapa</p>
        <button
          type="button"
          onClick={() => {
            this.setState({ fallo: false });
            this.props.onReintentar();
          }}
          className="flex min-h-12 items-center gap-2 rounded-boton-s border border-borde-campo bg-tarjeta px-4 text-boton-s font-semibold shadow-tarjeta hover:bg-hover"
        >
          <RotateCw aria-hidden className="size-5" />
          Reintentar
        </button>
      </div>
    );
  }
}

/**
 * Mapa con tiles de OpenStreetMap (§3). El color y la forma del pin dicen el alquiler
 * (círculo verde = sin alquiler, cuadrado azul = paga alquiler) y la prueba hidráulica va aparte (anillo y "!").
 */
export function MapView(props: MapViewProps) {
  const [intento, setIntento] = useState(0);
  return (
    <div className={cn("relative", props.className ?? "h-64 w-full overflow-hidden rounded-tarjeta bg-mapa")}>
      <LimiteMapa onReintentar={() => setIntento((n) => n + 1)}>
        <MapaLeaflet key={intento} {...props} />
      </LimiteMapa>
    </div>
  );
}
