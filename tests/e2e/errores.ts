import { expect, type Page } from "@playwright/test";

/** Textos de la pantalla de error por defecto de Next: no pueden aparecer nunca (Tarea 1). */
export const TEXTOS_ERROR_NEXT = [/This page couldn.t load/i, /Application error/i, /client-side exception/i];

/**
 * Junta errores de consola, avisos de consola y excepciones de la página.
 * `verificar()` falla si hubo alguno o si la página muestra la pantalla de error de Next.
 */
export function vigilarErrores(page: Page, { avisos = true }: { avisos?: boolean } = {}) {
  const lista: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" || (avisos && m.type() === "warning")) lista.push(`${m.type()}: ${m.text().slice(0, 300)} (${page.url()})`);
  });
  page.on("pageerror", (e) => lista.push(`pageerror: ${e.message.slice(0, 300)} (${page.url()})`));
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
