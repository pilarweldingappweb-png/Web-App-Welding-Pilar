/**
 * Versión vieja abierta (QA 15/12, iPhone en el Mapa: "TypeError: Load failed"). Cada vez que se publica una
 * versión nueva, Vercel deja de servir los archivos de la anterior: si el celu tenía la app abierta y le toca
 * cargar una parte (el mapa, una hoja), falla. Se arregla recargando: trae la versión nueva.
 *
 * Solo se recarga si el servidor confirma que hay OTRA versión publicada: en Safari "Load failed" sale ante
 * cualquier pedido cortado, y recargar por eso interrumpía lo que la persona estaba haciendo.
 * Y como mucho una vez por minuto, para no entrar en bucle.
 */

const CLAVE = "wp-recarga-version";
const ESPERA_MS = 60_000;
const MIA = process.env.NEXT_PUBLIC_VERSION ?? "local";

const PATRONES = [
  /ChunkLoadError/i,
  /Loading (?:CSS )?chunk [\w-]+ failed/i,
  /Failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /Importing a module script failed/i,
  /Load failed/i,
];

/** El error puede ser de un archivo de la app que no se pudo cargar. */
export function esErrorDeCarga(error: unknown): boolean {
  const texto =
    error instanceof Error ? `${error.name}: ${error.message}` : typeof error === "string" ? error : "";
  return PATRONES.some((p) => p.test(texto));
}

/** Pregunta al servidor qué versión está publicada. Ante cualquier duda, responde que no hay una nueva. */
export async function hayVersionNueva(): Promise<boolean> {
  if (MIA === "local") return false;
  try {
    const r = await fetch("/api/version", { cache: "no-store" });
    if (!r.ok) return false;
    const { version } = (await r.json()) as { version?: unknown };
    return typeof version === "string" && version !== "local" && version !== MIA;
  } catch {
    return false;
  }
}

/** Recarga solo si hay una versión nueva y no se recargó en el último minuto. Devuelve si recargó. */
export async function recargarSiHayVersionNueva(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    const ultima = Number(sessionStorage.getItem(CLAVE) ?? 0);
    if (Date.now() - ultima < ESPERA_MS) return false;
  } catch {
    // Sin sessionStorage: sigue, la versión igual se confirma con el servidor.
  }
  if (!(await hayVersionNueva())) return false;
  try {
    sessionStorage.setItem(CLAVE, String(Date.now()));
  } catch {
    // Nada.
  }
  window.location.reload();
  return true;
}
