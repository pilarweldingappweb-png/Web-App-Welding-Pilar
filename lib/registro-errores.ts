/**
 * Registro de errores en la tabla `errores_app` (Tarea 1), para encontrar los que pasan solo a veces.
 * Sin datos personales, recortado a 4 KB y sin romper nunca la app: si el registro falla, se ignora.
 */

const MAXIMO = 4096;
/** Como mucho estos registros por carga de página, para no llenar la tabla si algo entra en bucle. */
const TOPE_POR_PAGINA = 15;

let enviados = 0;
const vistos = new Set<string>();

/** Errores del navegador que no son de la app y no rompen nada (QA 18/12, F-09: el ServiceWorker no se registra con un certificado de prueba o en modo privado). */
const IGNORAR = [/ResizeObserver loop/i, /^Script error\.?$/i, /Failed to register a ServiceWorker/i];

/** Saca lo que puede ser personal: mails, teléfonos, CUIT, filas que Postgres copia en el mensaje y tokens. */
export function limpiarTexto(texto: string): string {
  return texto
    .replace(/Failing row contains \(.*?\)\.?/gs, "Failing row contains (…)")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[mail]")
    .replace(/\b\d{2}-?\d{8}-?\d\b/g, "[cuit]")
    .replace(/\+?\d[\d\s-]{8,}\d/g, "[número]")
    .replace(/([?&](?:token|code|access_token|refresh_token)=)[^&\s]+/gi, "$1[oculto]")
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[token]")
    .slice(0, MAXIMO);
}

export function describirError(error: unknown): { mensaje: string; stack: string | null } {
  if (error instanceof Error) {
    const digest = "digest" in error && typeof error.digest === "string" ? ` (digest ${error.digest})` : "";
    return { mensaje: limpiarTexto(`${error.name}: ${error.message}${digest}`), stack: error.stack ? limpiarTexto(error.stack) : null };
  }
  if (typeof error === "string") return { mensaje: limpiarTexto(error), stack: null };
  try {
    return { mensaje: limpiarTexto(JSON.stringify(error) ?? String(error)), stack: null };
  } catch {
    return { mensaje: "Error sin descripción", stack: null };
  }
}

/** Guarda el error en `errores_app`. Nunca tira: si no hay sesión o no hay red, no pasa nada. */
export function reportarError(error: unknown, origen: string): void {
  try {
    // El catálogo de componentes (/dev/ui) rompe a propósito para probar la pantalla de error: no se guarda.
    if (typeof window === "undefined" || window.location.pathname.startsWith("/dev/")) return;
    const { mensaje, stack } = describirError(error);
    if (IGNORAR.some((r) => r.test(mensaje))) return;
    const ruta = limpiarTexto(`${window.location.pathname} · ${origen}`).slice(0, 512);
    const clave = `${ruta}|${mensaje}`;
    if (vistos.has(clave) || enviados >= TOPE_POR_PAGINA) return;
    vistos.add(clave);
    enviados++;
    void import("./supabase/navegador")
      .then(({ supabaseNavegador }) =>
        supabaseNavegador()
          .from("errores_app")
          .insert({ ruta, mensaje, stack, user_agent: navigator.userAgent.slice(0, 512) }),
      )
      .catch(() => undefined);
  } catch {
    // El registro nunca rompe la app.
  }
}
