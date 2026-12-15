export type ParadaRecorrido = {
  id: string;
  orden: number;
  hecha: boolean;
  clienteId: string | null;
  nombre: string;
  direccion: string | null;
  lat: number | null;
  lng: number | null;
  pagaAlquiler: boolean;
  /** Prueba hidráulica de algún tubo del cliente: por vencer o vencida. */
  prueba: "por_vencer" | "vencida" | null;
  pedido: { id: string; tipo: "entrega" | "retiro"; cantidad: number; nota: string | null } | null;
};

function lugar(p: ParadaRecorrido): string {
  if (p.lat != null && p.lng != null) return `${p.lat},${p.lng}`;
  return p.direccion ? `${p.direccion}, Pilar, Buenos Aires` : p.nombre;
}

/** "Cómo llegar" a una parada: Google Maps con el destino, manejando. */
export function linkComoLlegar(p: ParadaRecorrido): string {
  return `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination: lugar(p), travelmode: "driving" })}`;
}

/**
 * "Arrancar con Google Maps" (§9.16, prueba 8.12): las paradas que faltan, en el orden elegido.
 * La última es el destino y las demás van como waypoints.
 */
export function linkGoogleMaps(paradas: ParadaRecorrido[]): string | null {
  const pendientes = paradas.filter((p) => !p.hecha);
  if (pendientes.length === 0) return null;
  const destino = pendientes[pendientes.length - 1]!;
  const params = new URLSearchParams({ api: "1", destination: lugar(destino), travelmode: "driving" });
  const intermedias = pendientes.slice(0, -1).map(lugar);
  if (intermedias.length) params.set("waypoints", intermedias.join("|"));
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/** Mueve una parada un lugar arriba o abajo y devuelve los ids en el orden nuevo. */
export function moverParada(ids: string[], id: string, direccion: -1 | 1): string[] {
  const i = ids.indexOf(id);
  const j = i + direccion;
  if (i < 0 || j < 0 || j >= ids.length) return ids;
  const copia = [...ids];
  [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  return copia;
}
