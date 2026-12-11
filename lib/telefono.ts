import { parsePhoneNumberFromString } from "libphonenumber-js/max";

/**
 * Teléfonos de Argentina en E.164 con el 9 de celular (§3): "11 5303-8409" → "+5491153038409".
 * Devuelve null si no es un número válido.
 */
export function normalizarTelefono(texto: string): string | null {
  const limpio = texto.trim();
  if (!limpio) return null;
  const numero = parsePhoneNumberFromString(limpio, "AR");
  if (!numero || !numero.isValid()) return null;
  let e164 = numero.number;
  // WhatsApp usa el 9 después del 54 para los celulares argentinos.
  if (e164.startsWith("+54") && !e164.startsWith("+549")) e164 = `+549${e164.slice(3)}`;
  return e164;
}

/** Para los links de wa.me: sin el +. */
export function numeroWhatsApp(e164: string): string {
  return e164.replace(/^\+/, "");
}

/** "+5491153038409" → "11 5303-8409" para mostrar. */
export function telefonoParaMostrar(e164: string): string {
  const numero = parsePhoneNumberFromString(e164.replace(/^\+549/, "+54"));
  return numero ? numero.formatNational().replace(/^0/, "") : e164;
}
