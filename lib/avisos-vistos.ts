/**
 * Avisos que ya viste. Se guardan en la base, por usuario (tabla `avisos_vistos`): así un celu nuevo o un
 * iPhone que borra los datos de la app no vuelve a mostrar todo como nuevo, y lo que ve el empleado no
 * cuenta como visto por el dueño. En este celu queda una copia (localStorage) solo para que el globito
 * se actualice al instante; cuando llega la base, manda la base.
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

/** Guarda la copia de este celu y avisa al menú. */
export function guardarCopia(claves: Iterable<string>): void {
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify([...claves].slice(0, 2000)));
  } catch {
    // Sin lugar o en modo privado: el globito espera a la base, no es grave.
  }
  window.dispatchEvent(new Event(EVENTO_AVISOS_VISTOS));
}

/** Cuántos de estos avisos son nuevos. */
export function contarNuevos(claves: string[], vistos: Set<string>): number {
  return claves.filter((c) => !vistos.has(c)).length;
}
