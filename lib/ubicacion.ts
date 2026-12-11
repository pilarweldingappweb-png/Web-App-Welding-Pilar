"use client";

export type Posicion = { lat: number; lng: number; precision: number };

/**
 * GPS (§8.5): alta precisión y 8 segundos como máximo. Sin permiso o sin señal devuelve null:
 * nunca bloquea la entrega.
 */
export function obtenerPosicion(opciones: { maximoAntiguedadMs?: number } = {}): Promise<Posicion | null> {
  return new Promise((resolver) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolver(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolver({ lat: p.coords.latitude, lng: p.coords.longitude, precision: Math.round(p.coords.accuracy) }),
      () => resolver(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: opciones.maximoAntiguedadMs ?? 0 },
    );
  });
}
