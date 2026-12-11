"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "./Skeleton";
import type { MapViewProps } from "./mapa-tipos";

export type { MapViewProps, PuntoMapa, FormaPunto } from "./mapa-tipos";

// Leaflet usa `window`: se carga solo en el navegador.
const MapaLeaflet = dynamic(() => import("./MapaLeaflet"), {
  ssr: false,
  loading: () => <Skeleton className="size-full rounded-none bg-mapa" />,
});

/**
 * Mapa con tiles de OpenStreetMap (§3). Los puntos usan forma además de color (§5.1):
 * círculo = sin alquiler, cuadrado = paga alquiler, rombo = prueba por vencer.
 */
export function MapView(props: MapViewProps) {
  return (
    <div className={props.className ?? "h-64 w-full overflow-hidden rounded-tarjeta bg-mapa"}>
      <MapaLeaflet {...props} />
    </div>
  );
}
