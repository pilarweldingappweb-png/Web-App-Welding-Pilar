/**
 * Versión vieja abierta (QA 15/12, iPhone en el Mapa: "TypeError: Load failed"). Cada vez que se publica una
 * versión nueva, Vercel deja de servir los archivos de la anterior: si el celu tenía la app abierta y le toca
 * cargar una parte (el mapa, una hoja), falla. Se arregla recargando: trae la versión nueva.
 * Se recarga solo una vez por minuto, para no entrar en bucle si el problema es otro (sin señal).
 */

const CLAVE = "wp-recarga-version";
const ESPERA_MS = 60_000;

const PATRONES = [
  /ChunkLoadError/i,
  /Loading chunk [\w-]+ failed/i,
  /Failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /Importing a module script failed/i,
  /^TypeError: Load failed$/i,
  /Load failed/i,
];

export function esVersionVieja(error: unknown): boolean {
  const texto =
    error instanceof Error ? `${error.name}: ${error.message}` : typeof error === "string" ? error : "";
  return PATRONES.some((p) => p.test(texto));
}

/** Recarga la página si no se recargó en el último minuto. Devuelve si recargó. */
export function recargarPorVersion(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const ultima = Number(sessionStorage.getItem(CLAVE) ?? 0);
    if (Date.now() - ultima < ESPERA_MS) return false;
    sessionStorage.setItem(CLAVE, String(Date.now()));
  } catch {
    // Sin sessionStorage (modo privado viejo): se recarga igual, una vez por carga.
  }
  window.location.reload();
  return true;
}
