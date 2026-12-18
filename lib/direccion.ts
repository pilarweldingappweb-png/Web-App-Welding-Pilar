import { z } from "zod";

/**
 * Dirección aproximada desde el GPS (Tarea 5 · cliente rápido): Nominatim de OpenStreetMap, gratis y sin clave,
 * el mismo proveedor de los mapas. Solo se pide una vez por cliente nuevo, en su primera entrega.
 * Devuelve null si no hay señal o no se entiende la respuesta: la dirección queda vacía y se completa en la ficha.
 */
const respuesta = z.object({
  address: z
    .object({
      road: z.string().optional(),
      house_number: z.string().optional(),
      suburb: z.string().optional(),
      neighbourhood: z.string().optional(),
      city: z.string().optional(),
      town: z.string().optional(),
      village: z.string().optional(),
    })
    .optional(),
});

export function armarDireccion(a: z.infer<typeof respuesta>["address"]): string | null {
  if (!a) return null;
  const calle = a.road ? `${a.road}${a.house_number ? ` ${a.house_number}` : ""}` : (a.neighbourhood ?? a.suburb);
  const lugar = a.town ?? a.city ?? a.village ?? a.suburb;
  const texto = [calle, lugar].filter((x, i, l) => x && l.indexOf(x) === i).join(", ");
  return texto ? texto.slice(0, 120) : null;
}

export async function direccionDesdeGps(lat: number, lng: number): Promise<string | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=es&lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}`;
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const d = respuesta.safeParse(await r.json());
    return d.success ? armarDireccion(d.data.address) : null;
  } catch {
    return null;
  }
}

const resultadoBusqueda = z.array(z.object({ lat: z.coerce.number(), lon: z.coerce.number(), display_name: z.string().optional() }));

/**
 * Ubicación desde una dirección escrita ("Belgrano 1450, Pilar"), con Nominatim de OpenStreetMap.
 * Prefiere resultados cerca de Pilar. Devuelve null si no la encuentra o no hay señal.
 */
export async function ubicacionDesdeDireccion(direccion: string): Promise<{ lat: number; lng: number } | null> {
  const texto = direccion.trim();
  if (texto.length < 4) return null;
  const consulta = /pilar|buenos aires|provincia|caba|capital/i.test(texto) ? texto : `${texto}, Pilar, Buenos Aires`;
  try {
    const url =
      "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=ar&accept-language=es" +
      `&viewbox=-59.15,-34.30,-58.65,-34.65&q=${encodeURIComponent(consulta)}`;
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const d = resultadoBusqueda.safeParse(await r.json());
    const primero = d.success ? d.data[0] : undefined;
    return primero ? { lat: primero.lat, lng: primero.lon } : null;
  } catch {
    return null;
  }
}

/** Caja de Argentina continental: una ubicación de cliente fuera de esto es un error de GPS o de mapa. */
export function dentroDeArgentina(lat: number, lng: number): boolean {
  return lat >= -55.1 && lat <= -21.7 && lng >= -73.6 && lng <= -53.6;
}
