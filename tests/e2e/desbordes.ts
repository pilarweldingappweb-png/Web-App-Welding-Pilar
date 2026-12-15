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
  await esperarTocablesGrandes(page, contexto);
}

/**
 * Benchmarking de UX §1.4: todo elemento interactivo visible mide al menos 48 × 48 px. El área puede venir
 * del `<label>` que envuelve al control (radios y casillas). Fuera: el mapa (Leaflet) y lo que no se ve.
 */
export async function buscarTocablesChicos(page: Page, minimo = 48): Promise<string[]> {
  return page.evaluate((min) => {
    const sel = "a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=link], [role=radio], [role=checkbox]";
    const chicos: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
      if (el.closest(".leaflet-container, [hidden], [aria-hidden='true'], dialog:not([open]), .sr-only")) continue;
      if (el.matches("input[type=file]")) continue;
      const st = getComputedStyle(el);
      if (st.visibility === "hidden" || st.display === "none" || st.opacity === "0") continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      // Fuera de la pantalla a propósito (p. ej. "Saltar al contenido" hasta que tiene el foco).
      if (r.right < 0 || r.bottom < 0 || r.left > document.documentElement.scrollWidth) continue;
      const caja = el.closest("label")?.getBoundingClientRect() ?? r;
      const alto = Math.max(r.height, caja.height);
      const ancho = Math.max(r.width, caja.width);
      if (alto < min - 0.5 || ancho < min - 0.5) {
        const nombre = (el.getAttribute("aria-label") ?? el.textContent ?? el.getAttribute("placeholder") ?? el.tagName).replace(/\s+/g, " ").trim().slice(0, 40);
        chicos.push(`${el.tagName.toLowerCase()} ${Math.round(ancho)}×${Math.round(alto)} «${nombre}»`);
      }
    }
    return [...new Set(chicos)];
  }, minimo);
}

export async function esperarTocablesGrandes(page: Page, contexto: string) {
  expect(await buscarTocablesChicos(page), `${contexto}: hay áreas tocables de menos de 48 × 48 px`).toEqual([]);
}
