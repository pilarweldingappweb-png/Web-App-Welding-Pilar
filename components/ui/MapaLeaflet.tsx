"use client";

import { observarTamano } from "@/lib/observar-tamano";
import "leaflet/dist/leaflet.css";
import { circle, control, divIcon, latLngBounds, layerGroup, map as crearMapa, marker, polyline, tileLayer, type LayerGroup, type Map as MapaL } from "leaflet";
import { useEffect, useEffectEvent, useRef } from "react";
import { Expand } from "lucide-react";
import { pedirRutaAuto } from "@/lib/ruta-auto";
import { htmlPin } from "./MarcaMapa";
import type { MapViewProps, PuntoMapa } from "./mapa-tipos";

const HTML_YO =
  '<span class="relative block size-5">' +
  '<span class="absolute inset-0 animate-pulso rounded-full bg-accion"></span>' +
  '<span class="absolute inset-0 rounded-full border-[3px] border-blanco bg-accion"></span></span>';

/** Lee un color del sistema de diseño (§5.1) para las líneas SVG de Leaflet, que no aceptan clases. */
function colorToken(nombre: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--color-${nombre}`).trim();
}

const sinMovimiento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const TOQUE_MINIMO = 44;

function icono(p: PuntoMapa, elegido: boolean) {
  if (p.forma === "yo")
    return divIcon({
      className: "",
      html: HTML_YO,
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });
  const conNumero = p.numero !== undefined;
  // El dibujo sigue chico (26 a 42 px), pero el área para tocar es de 44 px como mínimo (QA 18/12, F-04).
  const lado = Math.max(TOQUE_MINIMO, conNumero ? (elegido ? 42 : 34) : elegido ? 38 : 26);
  const pin = htmlPin({
    forma: p.forma,
    prueba: p.prueba ?? null,
    elegido,
    numero: p.numero,
    hecha: p.hecha,
  });
  return divIcon({
    className: "",
    html: `<span style="display:flex;width:100%;height:100%;align-items:center;justify-content:center">${pin}</span>`,
    iconSize: [lado, lado],
    iconAnchor: [lado / 2, lado / 2],
  });
}

/** Todos los puntos a la vista (con `verTodos`) o el centro pedido. */
function encuadrar(
  mapa: MapaL,
  animar: boolean,
  d: {
    puntos: PuntoMapa[];
    verTodos: boolean;
    centro: { lat: number; lng: number };
    zoom: number;
  },
) {
  const animate = animar && !sinMovimiento();
  const clientes = d.puntos.filter((p) => p.forma !== "yo");
  if (d.verTodos && clientes.length > 1) {
    mapa.fitBounds(latLngBounds(clientes.map((p) => [p.lat, p.lng])), {
      padding: [36, 36],
      maxZoom: 15,
      animate,
    });
  } else if (d.verTodos && clientes[0]) {
    mapa.setView([clientes[0].lat, clientes[0].lng], 15, { animate });
  } else {
    mapa.setView([d.centro.lat, d.centro.lng], d.zoom, { animate });
  }
}

/**
 * Mapa con Leaflet sin react-leaflet (Tarea 1). Con `cacheComponents`, Next oculta la pantalla en un
 * `<Activity>` al salir y la vuelve a mostrar al volver: los efectos se desmontan y se montan otra vez.
 * react-leaflet reusaba el mapa ya borrado (`_leaflet_pos` de undefined, "Map container is being reused").
 * Acá cada montaje crea su propio `<div>` y su propia instancia, y el desmontaje la frena y la borra entera.
 */
export default function MapaLeaflet({
  centro,
  zoom = 15,
  puntos = [],
  seleccionado = null,
  verTodos = false,
  lineaRecorrido = false,
  precisionM,
  onPunto,
  onMapa,
  onRuta,
  estatico = false,
}: MapViewProps) {
  const caja = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<MapaL | null>(null);
  const capaRef = useRef<LayerGroup | null>(null);
  /** Línea del recorrido aparte de los pines: cambiar el pin elegido no vuelve a pedir el camino. */
  const rutaRef = useRef<LayerGroup | null>(null);

  const tocar = useEffectEvent((id: string) => onPunto?.(id));
  const tocarMapa = useEffectEvent((lat: number, lng: number) => onMapa?.({ lat, lng }));
  const avisarRuta = useEffectEvent((r: Parameters<NonNullable<MapViewProps["onRuta"]>>[0]) => onRuta?.(r));

  /** Encuadre inicial: todos los puntos (con `verTodos`) o el centro pedido. */
  const encuadrarAlCrear = useEffectEvent((mapa: MapaL) => encuadrar(mapa, false, { puntos, verTodos, centro, zoom }));

  // Crear y borrar la instancia.
  useEffect(() => {
    const host = caja.current;
    if (!host) return;
    const el = document.createElement("div");
    el.className = "size-full bg-mapa";
    host.appendChild(el);
    const mapa = crearMapa(el, {
      dragging: !estatico,
      scrollWheelZoom: false,
      doubleClickZoom: !estatico,
      touchZoom: !estatico,
      boxZoom: !estatico,
      zoomControl: false,
      keyboard: !estatico,
      attributionControl: true,
    });
    mapa.attributionControl.setPrefix(false);
    // Botones de zoom con nombre en castellano (Leaflet los trae en inglés).
    if (!estatico) control.zoom({ zoomInTitle: "Acercar", zoomOutTitle: "Alejar" }).addTo(mapa);
    // Leaflet le pone tabindex="0" para moverlo con las flechas: con rol y nombre el lector sabe qué es (WCAG 4.1.2).
    if (!estatico) {
      el.setAttribute("role", "region");
      el.setAttribute("aria-label", "Mapa: movelo con las flechas y acercá con + y −");
    }
    tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(mapa);
    rutaRef.current = layerGroup().addTo(mapa);
    capaRef.current = layerGroup().addTo(mapa);
    mapaRef.current = mapa;
    encuadrarAlCrear(mapa);
    mapa.on("click", (e) => tocarMapa(e.latlng.lat, e.latlng.lng));
    // Cambio de tamaño de la caja (girar el celu, compu ↔ celu): Leaflet no se entera solo.
    const dejarDeObservar = observarTamano(host, () => {
      if (mapaRef.current === mapa) mapa.invalidateSize({ animate: false });
    });
    return () => {
      dejarDeObservar();
      mapaRef.current = null;
      capaRef.current = null;
      rutaRef.current = null;
      mapa.stop();
      mapa.off();
      mapa.remove();
      el.remove();
    };
  }, [estatico]);

  // Los efectos de abajo corren después del de arriba en el mismo montaje (React respeta el orden),
  // así que siempre encuentran la instancia nueva.
  // Pines, línea del recorrido y círculo de precisión.
  const clave = JSON.stringify(puntos);
  useEffect(() => {
    const capa = capaRef.current;
    if (!capa) return;
    capa.clearLayers();
    const lista: PuntoMapa[] = JSON.parse(clave);
    const yo = lista.find((p) => p.forma === "yo");
    if (yo && precisionM !== undefined) {
      circle([yo.lat, yo.lng], {
        radius: precisionM,
        color: colorToken("accion"),
        weight: 1,
        fillOpacity: 0.12,
        interactive: false,
      }).addTo(capa);
    }
    for (const p of lista) {
      const elegido = p.id === seleccionado;
      const m = marker([p.lat, p.lng], {
        icon: icono(p, elegido),
        title: p.etiqueta,
        alt: p.etiqueta,
        keyboard: Boolean(onPunto) && p.forma !== "yo",
        interactive: Boolean(onPunto) && p.forma !== "yo",
        zIndexOffset: elegido ? 1000 : 0,
      });
      if (onPunto && p.forma !== "yo") m.on("click", () => tocar(p.id));
      m.addTo(capa);
    }
  }, [clave, seleccionado, precisionM, onPunto]);

  // Línea del recorrido: primero punteada (une las paradas en orden) y, cuando llega, el camino en auto
  // por las calles. Si el servicio de rutas no responde, queda la punteada.
  const paradasClave = lineaRecorrido
    ? JSON.stringify(puntos.filter((p) => p.numero !== undefined).map((p) => [p.lat, p.lng]))
    : "[]";
  useEffect(() => {
    const capa = rutaRef.current;
    if (!capa) return;
    capa.clearLayers();
    const paradas: [number, number][] = JSON.parse(paradasClave);
    if (paradas.length < 2) {
      if (lineaRecorrido) avisarRuta(null);
      return;
    }
    const punteada = polyline(paradas, { color: colorToken("tinta"), weight: 3, dashArray: "6 8", interactive: false }).addTo(capa);
    avisarRuta("cargando");
    const corte = new AbortController();
    void pedirRutaAuto(
      paradas.map(([lat, lng]) => ({ lat, lng })),
      corte.signal,
    ).then((ruta) => {
      if (corte.signal.aborted || rutaRef.current !== capa) return;
      if (!ruta) {
        avisarRuta("sin_ruta");
        return;
      }
      capa.removeLayer(punteada);
      // Borde claro abajo y línea de tinta arriba: se lee sobre calles de cualquier color.
      polyline(ruta.linea, { color: colorToken("tarjeta"), weight: 8, opacity: 0.9, interactive: false }).addTo(capa);
      polyline(ruta.linea, { color: colorToken("tinta"), weight: 4.5, interactive: false }).addTo(capa);
      avisarRuta({ metros: ruta.metros, segundos: ruta.segundos });
    });
    return () => corte.abort();
  }, [paradasClave, lineaRecorrido]);

  // Pin elegido: el mapa se centra en él con una animación corta.
  const elegido = puntos.find((p) => p.id === seleccionado);
  const [latE, lngE] = elegido ? [elegido.lat, elegido.lng] : [null, null];
  useEffect(() => {
    const mapa = mapaRef.current;
    if (!mapa || latE === null || lngE === null) return;
    const z = Math.max(mapa.getZoom(), 15);
    if (sinMovimiento()) mapa.setView([latE, lngE], z, { animate: false });
    else mapa.flyTo([latE, lngE], z, { duration: 0.45 });
  }, [latE, lngE]);

  // Sin `verTodos` ni pin elegido, el mapa sigue al centro (mini mapa de "¿Dónde lo dejás?" con el GPS).
  useEffect(() => {
    const mapa = mapaRef.current;
    if (!mapa || verTodos || seleccionado) return;
    const actual = mapa.getCenter();
    if (Math.abs(actual.lat - centro.lat) < 1e-6 && Math.abs(actual.lng - centro.lng) < 1e-6) return;
    mapa.setView([centro.lat, centro.lng], Math.max(mapa.getZoom(), zoom), {
      animate: !sinMovimiento(),
    });
  }, [centro.lat, centro.lng, zoom, verTodos, seleccionado]);

  return (
    // Leaflet usa z-index de hasta 1000 en sus capas: aislado, nunca tapa la barra de abajo ni el botón de escanear.
    <div className="relative isolate z-0 size-full">
      <div ref={caja} className="absolute inset-0" />
      {verTodos && !estatico && (
        <button
          type="button"
          onClick={() => mapaRef.current && encuadrar(mapaRef.current, true, { puntos, verTodos, centro, zoom })}
          className="absolute top-2.5 right-2.5 z-[1000] flex min-h-12 items-center gap-1.5 rounded-boton-s border border-borde-campo bg-tarjeta px-3 text-boton-s font-semibold text-tinta hover:bg-hover"
        >
          <Expand aria-hidden className="size-5" />
          Ver todos
        </button>
      )}
    </div>
  );
}
