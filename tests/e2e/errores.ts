import { expect, type Page } from "@playwright/test";

/** Textos de la pantalla de error por defecto de Next: no pueden aparecer nunca (Tarea 1). */
export const TEXTOS_ERROR_NEXT = [/This page couldn.t load/i, /Application error/i, /client-side exception/i];

/**
 * WebKit (iPhone) avisa como error cada carga que se corta al cambiar de pantalla: las páginas que Next
 * prepara por adelantado y el lector de códigos que se baja por detrás (PrecargarLector, que se vuelve a
 * preparar al abrir el escáner). No son fallas de la app (15/12).
 */
const CORTES_WEBKIT = [
  /due to access control checks\.?$/,
  /^TypeError: Load failed$/,
  /wasm streaming compile failed|falling back to ArrayBuffer instantiation|both async and sync fetching of the wasm failed/,
];

/**
 * Junta errores de consola, avisos de consola y excepciones de la página.
 * `verificar()` falla si hubo alguno o si la página muestra la pantalla de error de Next.
 */
export function vigilarErrores(page: Page, { avisos = true }: { avisos?: boolean } = {}) {
  const lista: string[] = [];
  const webkit = page.context().browser()?.browserType().name() === "webkit";
  const anotar = (texto: string, linea: string) => {
    if (webkit && CORTES_WEBKIT.some((r) => r.test(texto))) return;
    lista.push(linea);
  };
  page.on("console", (m) => {
    if (m.type() === "error" || (avisos && m.type() === "warning")) anotar(m.text(), `${m.type()}: ${m.text().slice(0, 300)} (${page.url()})`);
  });
  page.on("pageerror", (e) => anotar(e.message, `pageerror: ${e.message.slice(0, 300)} (${page.url()})`));
  return {
    lista,
    async sinPantallaDeError() {
      for (const t of TEXTOS_ERROR_NEXT) await expect(page.getByText(t)).toHaveCount(0);
    },
    verificar() {
      expect(lista, "errores en la consola o en la página").toEqual([]);
    },
  };
}
