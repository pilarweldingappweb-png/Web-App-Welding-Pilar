/**
 * Códigos de los tubos (§1): número grabado + `WP`, con o sin `P` adelante (P1130291WP, 1383626WP).
 * Las etiquetas reales no llevan la P y el dueño confirmó (15/12) que el número es el grabado en el metal.
 * No todos lo cumplen: se busca siempre por código y por número grabado.
 */

const PATRON = /^P?(\d+)WP$/;

/** Saca espacios y pasa a mayúsculas lo leído o escrito. */
export function normalizarCodigo(texto: string): string {
  return texto.replace(/\s+/g, "").toUpperCase();
}

/** Número grabado a partir del código, solo si cumple el patrón. */
export function numeroGrabadoDeCodigo(codigo: string): string | null {
  const m = PATRON.exec(normalizarCodigo(codigo));
  return m?.[1] ?? null;
}

export function esSoloNumeros(texto: string): boolean {
  return /^\d+$/.test(normalizarCodigo(texto));
}
