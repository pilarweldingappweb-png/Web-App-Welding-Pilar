/**
 * Avisos que ya viste (QA 13/12): el globito del menú cuenta solo los nuevos desde la última vez que
 * entraste a Avisos. Se guarda en este celu o compu (localStorage); adentro de Avisos se ven todos igual.
 */
const CLAVE = "avisos-vistos";
export const EVENTO_AVISOS_VISTOS = "avisos-vistos";

export function leerVistos(): Set<string> {
  try {
    const crudo = window.localStorage.getItem(CLAVE);
    const lista: unknown = crudo ? JSON.parse(crudo) : [];
    return new Set(Array.isArray(lista) ? lista.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

/** Guarda los avisos de ahora como vistos (los resueltos se van solos) y avisa al menú. */
export function marcarVistos(claves: string[]): void {
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify(claves.slice(0, 2000)));
  } catch {
    // Sin lugar o en modo privado: el globito sigue contando todo, no es grave.
  }
  window.dispatchEvent(new Event(EVENTO_AVISOS_VISTOS));
}

/** Cuántos de estos avisos son nuevos. */
export function contarNuevos(claves: string[], vistos: Set<string>): number {
  return claves.filter((c) => !vistos.has(c)).length;
}
