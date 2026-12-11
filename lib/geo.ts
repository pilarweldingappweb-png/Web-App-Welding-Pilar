/** Ubicación y sugerencia de cliente por cercanía (§8.5). */

export type Punto = { lat: number; lng: number };

const RADIO_TIERRA_M = 6_371_000;
export const RADIO_SUGERENCIA_M = 150;

/** Distancia en metros (haversine). */
export function distanciaMetros(a: Punto, b: Punto): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * RADIO_TIERRA_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Los clientes con ubicación a menos de 150 m, del más cercano al más lejano (hasta 2). */
export function sugerirClientes<T extends { lat: number | null; lng: number | null }>(
  posicion: Punto,
  clientes: readonly T[],
  radio: number = RADIO_SUGERENCIA_M,
): (T & { distancia: number })[] {
  return clientes
    .flatMap((c) =>
      c.lat === null || c.lng === null ? [] : [{ ...c, distancia: distanciaMetros(posicion, { lat: c.lat, lng: c.lng }) }],
    )
    .filter((c) => c.distancia <= radio)
    .sort((a, b) => a.distancia - b.distancia)
    .slice(0, 2);
}

/** Centro por defecto de los mapas: Pilar. */
export const PILAR = { lat: -34.4587, lng: -58.9142 };
