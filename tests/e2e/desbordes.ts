import { expect, type Page } from "@playwright/test";

/** Anchos obligatorios de §5.5 y §12.4. */
export const ANCHOS = [320, 390, 1024, 1440] as const;

export type Desborde = { selector: string; texto: string; scrollWidth: number; clientWidth: number };

/**
 * §12.4: ningún elemento con texto puede tener `scrollWidth > clientWidth + 1`
 * (salvo dentro de contenedores con `overflow-x: auto`) y el `body` no puede tener scroll horizontal.
 */
export async function buscarDesbordes(page: Page): Promise<{ body: boolean; elementos: Desborde[] }> {
  return page.evaluate(() => {
    const dentroDeScroll = (el: Element): boolean => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        const ox = getComputedStyle(p).overflowX;
        if (ox === "auto" || ox === "scroll") return true;
      }
      return false;
    };
    const describir = (el: Element): string => {
      const id = el.id ? `#${el.id}` : "";
      const clase = typeof el.className === "string" ? `.${el.className.trim().split(/\s+/).slice(0, 3).join(".")}` : "";
      return `${el.tagName.toLowerCase()}${id}${clase}`;
    };
    const elementos: Array<{ selector: string; texto: string; scrollWidth: number; clientWidth: number }> = [];
    for (const el of Array.from(document.body.querySelectorAll<HTMLElement>("*"))) {
      if (el.closest(".leaflet-container, svg, script, style, dialog:not([open])")) continue;
      const tieneTexto = Array.from(el.childNodes).some(
        (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim().length > 0,
      );
      if (!tieneTexto) continue;
      const estilo = getComputedStyle(el);
      if (estilo.display === "inline" || estilo.display === "none") continue;
      if (estilo.textOverflow === "ellipsis") continue; // corte deliberado con "…"
      if (estilo.position === "absolute" && el.clientWidth <= 1) continue; // solo para lectores de pantalla (sr-only)
      if (el.scrollWidth > el.clientWidth + 1 && !dentroDeScroll(el)) {
        elementos.push({
          selector: describir(el),
          texto: (el.textContent ?? "").trim().slice(0, 60),
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
        });
      }
    }
    const body = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
    return { body, elementos };
  });
}

export async function esperarSinDesbordes(page: Page, contexto: string) {
  const resultado = await buscarDesbordes(page);
  expect(resultado.body, `${contexto}: el body tiene scroll horizontal`).toBe(false);
  expect(resultado.elementos, `${contexto}: hay texto que se sale de su caja`).toEqual([]);
}
