import { differenceInCalendarDays } from "date-fns";
import { es } from "date-fns/locale";
import { formatInTimeZone, toZonedTime } from "date-fns-tz";

/** Zona fija del negocio (§3). */
export const ZONA_AR = "America/Argentina/Buenos_Aires";

/** `10/12/2026` en hora de Argentina. */
export function fechaCorta(fecha: Date): string {
  return formatInTimeZone(fecha, ZONA_AR, "dd/MM/yyyy", { locale: es });
}

/** `09:42` en hora de Argentina. */
export function hora(fecha: Date): string {
  return formatInTimeZone(fecha, ZONA_AR, "HH:mm", { locale: es });
}

/** `Jueves 10 de diciembre` (encabezado del Inicio). */
export function fechaLarga(fecha: Date): string {
  const texto = formatInTimeZone(fecha, ZONA_AR, "EEEE d 'de' MMMM", { locale: es });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Días de calendario entre dos instantes, contados en hora de Argentina. */
export function diasEntre(desde: Date, hasta: Date): number {
  return differenceInCalendarDays(toZonedTime(hasta, ZONA_AR), toZonedTime(desde, ZONA_AR));
}

/**
 * Fecha relativa (§5.4): "Hoy 09:42", "Ayer 18:10", "hace 3 días";
 * a partir de 7 días, la fecha corta.
 */
export function fechaRelativa(fecha: Date, ahora: Date = new Date()): string {
  const dias = diasEntre(fecha, ahora);
  if (dias <= 0) return `Hoy ${hora(fecha)}`;
  if (dias === 1) return `Ayer ${hora(fecha)}`;
  if (dias < 7) return `hace ${dias} días`;
  return fechaCorta(fecha);
}

/**
 * Día en Argentina ("AAAA-MM-DD") de un momento guardado en la base. No cortar el texto con `slice(0, 10)`:
 * eso da el día en UTC, y desde las 21 h ya es "mañana" (QA 14/12: "desde hoy" en la lista y "desde el 13/12"
 * en la ficha).
 */
export function fechaAr(momento: string | Date): string {
  return formatInTimeZone(typeof momento === "string" ? new Date(momento) : momento, ZONA_AR, "yyyy-MM-dd");
}

/** Fecha de hoy en Argentina, "AAAA-MM-DD" (igual que `hoy_ar()` en la base). */
export function hoyAr(ahora: Date = new Date()): string {
  return formatInTimeZone(ahora, ZONA_AR, "yyyy-MM-dd");
}
