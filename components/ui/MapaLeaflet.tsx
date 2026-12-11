"use client";

import "leaflet/dist/leaflet.css";
import { divIcon, type DivIcon } from "leaflet";
import { Circle, MapContainer, Marker, Polyline, TileLayer } from "react-leaflet";
import type { FormaPunto, MapViewProps, PuntoMapa } from "./mapa-tipos";

const HTML_FORMA: Record<Exclude<FormaPunto, "parada">, string> = {
  circulo: '<span class="block size-6 rounded-full border-[2.5px] border-blanco bg-ok"></span>',
  cuadrado: '<span class="block size-6 rounded-[0.25rem] border-[2.5px] border-blanco bg-peligro"></span>',
  rombo: '<span class="block size-5 rotate-45 rounded-[0.2rem] border-[2.5px] border-blanco bg-alerta"></span>',
  yo:
    '<span class="relative block size-5">' +
    '<span class="absolute inset-0 animate-pulso rounded-full bg-accion"></span>' +
    '<span class="absolute inset-0 rounded-full border-[3px] border-blanco bg-accion"></span></span>',
};

/** Lee un color del sistema de diseño (§5.1) para las líneas SVG de Leaflet, que no aceptan clases. */
function colorToken(nombre: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--color-${nombre}`).trim();
}

function icono(punto: PuntoMapa): DivIcon {
  if (punto.forma === "parada") {
    return divIcon({
      className: "",
      html:
        '<span class="flex size-9 items-center justify-center rounded-full border-[2.5px] border-blanco ' +
        `bg-accion text-secundario font-extrabold text-blanco">${punto.numero ?? ""}</span>`,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
    });
  }
  return divIcon({ className: "", html: HTML_FORMA[punto.forma], iconSize: [24, 24], iconAnchor: [12, 12] });
}

export default function MapaLeaflet({
  centro,
  zoom = 15,
  puntos = [],
  lineaRecorrido = false,
  precisionM,
  onPunto,
  estatico = false,
}: MapViewProps) {
  const paradas = puntos.filter((p) => p.forma === "parada");
  const yo = puntos.find((p) => p.forma === "yo");

  return (
    <MapContainer
      center={[centro.lat, centro.lng]}
      zoom={zoom}
      className="size-full bg-mapa"
      dragging={!estatico}
      scrollWheelZoom={false}
      doubleClickZoom={!estatico}
      touchZoom={!estatico}
      zoomControl={!estatico}
      keyboard={!estatico}
      attributionControl
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {lineaRecorrido && paradas.length > 1 && (
        <Polyline
          positions={paradas.map((p) => [p.lat, p.lng] as [number, number])}
          pathOptions={{ color: colorToken("tinta"), weight: 3, dashArray: "6 8" }}
        />
      )}
      {yo && precisionM !== undefined && (
        <Circle
          center={[yo.lat, yo.lng]}
          radius={precisionM}
          pathOptions={{ color: colorToken("accion"), weight: 1, fillOpacity: 0.12 }}
        />
      )}
      {puntos.map((p) => (
        <Marker
          key={p.id}
          position={[p.lat, p.lng]}
          icon={icono(p)}
          title={p.etiqueta}
          alt={p.etiqueta}
          keyboard={Boolean(onPunto)}
          eventHandlers={onPunto ? { click: () => onPunto(p.id) } : undefined}
        />
      ))}
    </MapContainer>
  );
}
