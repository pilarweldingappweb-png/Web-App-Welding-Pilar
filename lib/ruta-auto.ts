/**
 * Camino en auto por calles reales entre las paradas del recorrido, en el orden dado.
 * Servicio gratuito y sin clave de OpenStreetMap (OSRM público, decisión 14/12): sin garantía, así que
 * si no responde se devuelve null y el mapa sigue con la línea punteada que une las paradas.
 */

export type Coordenada = { lat: number; lng: number };

export type RutaAuto = {
  /** Puntos del camino, [lat, lng], listos para Leaflet. */
  linea: [number, number][];
  metros: number;
  segundos: number;
};

const SERVIDOR = "https://router.project-osrm.org/route/v1/driving";
/** El servicio acepta hasta 100 puntos por pedido; un recorrido del día tiene muchos menos. */
const MAX_PUNTOS = 100;
const ESPERA_MS = 10_000;

/** Mismo recorrido, misma respuesta: no se vuelve a pedir al mover el mapa o al volver a la pantalla. */
const memoria = new Map<string, RutaAuto>();

export function claveRuta(puntos: Coordenada[]): string {
  return puntos.map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(";");
}

type RespuestaOsrm = {
  code?: string;
  routes?: { distance: number; duration: number; geometry: { type: string; coordinates: [number, number][] } }[];
};

/** De la respuesta de OSRM a la ruta; null si no trae un camino usable. */
export function leerRespuestaOsrm(r: RespuestaOsrm): RutaAuto | null {
  const ruta = r.code === "Ok" ? r.routes?.[0] : undefined;
  const coords = ruta?.geometry?.coordinates;
  if (!ruta || !Array.isArray(coords) || coords.length < 2) return null;
  return { linea: coords.map(([lng, lat]) => [lat, lng]), metros: ruta.distance, segundos: ruta.duration };
}

export async function pedirRutaAuto(puntos: Coordenada[], senal?: AbortSignal): Promise<RutaAuto | null> {
  if (puntos.length < 2 || puntos.length > MAX_PUNTOS) return null;
  const clave = claveRuta(puntos);
  const guardada = memoria.get(clave);
  if (guardada) return guardada;
  const tiempo = AbortSignal.timeout(ESPERA_MS);
  try {
    const resp = await fetch(`${SERVIDOR}/${clave}?overview=full&geometries=geojson`, {
      signal: senal ? AbortSignal.any([senal, tiempo]) : tiempo,
    });
    if (!resp.ok) return null;
    const ruta = leerRespuestaOsrm((await resp.json()) as RespuestaOsrm);
    if (ruta) memoria.set(clave, ruta);
    return ruta;
  } catch {
    return null;
  }
}

/** "23 km · 41 min", "800 m · 3 min", "1 h 10 min". */
export function textoRuta(metros: number, segundos: number): string {
  const distancia = metros < 1000 ? `${Math.round(metros / 50) * 50 || 50} m` : `${new Intl.NumberFormat("es-AR", { maximumFractionDigits: metros < 10_000 ? 1 : 0 }).format(metros / 1000)} km`;
  const min = Math.max(1, Math.round(segundos / 60));
  const tiempo = min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`;
  return `${distancia} · ${tiempo}`;
}
