import { mkdirSync, writeFileSync } from "node:fs";
import { test, type Page } from "@playwright/test";
import { entrarComo, escucharConsola, esperarQuieta, leerDatos, nuevoContexto, pasarClave, type Rol, type Tamano } from "./ayuda-qa";
import type { DatosQA } from "./datos-qa";

/**
 * Testeo completo, §1: inventario de todo lo tocable por pantalla, rol y tamaño.
 * Para cada elemento: tamaño, cursor, cambio con el mouse encima (compu), efecto al apretar (celu),
 * foco con Tab (compu) y si parece tocable sin serlo. No toca nada que guarde: solo mira.
 */

const SEED = { tubo: "00000000-0000-4000-c000-000000000001", glo: "00000000-0000-4000-b000-000000000001" };
const SALIDA = ".playwright-mcp/testeo";

const PANTALLAS: Array<[string, (d: DatosQA) => string, Rol[]]> = [
  ["inicio", () => "/", ["duenio", "empleado"]],
  ["escanear", () => "/escanear", ["duenio", "empleado"]],
  ["tubos", () => "/tubos", ["duenio", "empleado"]],
  ["tubo-ficha", () => `/tubos/${SEED.tubo}`, ["duenio", "empleado"]],
  ["tubo-accion", () => `/tubos/${SEED.tubo}/accion`, ["duenio", "empleado"]],
  ["tubo-nuevo", () => "/tubos/nuevo", ["duenio"]],
  ["clientes", () => "/clientes", ["duenio", "empleado"]],
  ["cliente-ficha", (d) => `/clientes/${d.largo}`, ["duenio", "empleado"]],
  ["cliente-cuenta", (d) => `/clientes/${d.largo}?ver=cuenta`, ["duenio"]],
  ["cliente-editar", (d) => `/clientes/${d.largo}/editar`, ["duenio"]],
  ["cliente-nuevo", () => "/clientes/nuevo", ["duenio"]],
  ["cargar-varios", () => "/clientes/importar", ["duenio"]],
  ["factura", (d) => `/clientes/${d.largo}/factura`, ["duenio"]],
  ["pago", (d) => `/clientes/${d.largo}/pago`, ["duenio", "empleado"]],
  ["cobros-mes", () => "/cobros", ["duenio"]],
  ["cobros-deben", () => "/cobros?ver=deben", ["duenio"]],
  ["cobros-confirmar", () => "/cobros?ver=confirmar", ["duenio"]],
  ["avisos", () => "/avisos", ["duenio", "empleado"]],
  ["recorrido", () => "/recorrido", ["duenio"]],
  ["mapa", () => "/mapa", ["duenio"]],
  ["tandas", () => "/tandas", ["duenio"]],
  ["tanda", (d) => `/tandas/${d.tanda}`, ["duenio"]],
  ["tanda-nueva", () => "/tandas/nueva", ["duenio"]],
  ["camion", () => "/camion", ["duenio", "empleado"]],
  ["camion-cargar", () => "/camion/cargar", ["duenio", "empleado"]],
  ["camion-cerrar", () => "/camion/cerrar", ["duenio", "empleado"]],
  ["remito", (d) => `/remitos/${d.remito}`, ["duenio"]],
  ["configuracion", () => "/configuracion", ["duenio"]],
  ["usuarios", () => "/configuracion/usuarios", ["duenio"]],
  ["negocio", () => "/configuracion/negocio", ["duenio"]],
  ["precios", () => "/configuracion/precios", ["duenio"]],
  ["alquiler", () => "/configuracion/alquiler", ["duenio"]],
  ["gases", () => "/configuracion/gases", ["duenio"]],
  ["config-avisos", () => "/configuracion/avisos", ["duenio"]],
];

const TAM: Tamano[] = [
  { nombre: "celu390", ancho: 390, alto: 844, celu: true },
  { nombre: "compu1280", ancho: 1280, alto: 800, celu: false },
];

type Elemento = {
  i: number;
  tipo: string;
  texto: string;
  ancho: number;
  alto: number;
  cursor: string;
  desactivado: boolean;
  hover?: boolean;
  apretar?: boolean;
};

const SELECTOR =
  "a[href], button, summary, [role='button'], [role='tab'], [role='link'], input[type='checkbox'], input[type='radio'], select";

async function listar(page: Page): Promise<Elemento[]> {
  return page.evaluate((sel) => {
    const vis = (el: Element) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && !el.closest("[hidden], [aria-hidden='true'], dialog:not([open])");
    };
    const els = Array.from(document.querySelectorAll<HTMLElement>(sel)).filter(vis);
    return els.map((el, i) => {
      el.dataset.qaInv = String(i);
      const r = el.getBoundingClientRect();
      const texto = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("title") || "").replace(/\s+/g, " ").trim().slice(0, 50);
      return {
        i,
        tipo: el.tagName.toLowerCase() + (el.getAttribute("role") ? `[${el.getAttribute("role")}]` : ""),
        texto,
        ancho: Math.round(r.width),
        alto: Math.round(r.height),
        cursor: getComputedStyle(el).cursor,
        desactivado: (el as HTMLButtonElement).disabled === true || el.getAttribute("aria-disabled") === "true",
      };
    });
  }, SELECTOR);
}

/** Lo que parece tocable y no lo es: cursor de mano, chevron o clases hover: fuera de un elemento tocable. */
async function pareceYNoEs(page: Page): Promise<string[]> {
  return page.evaluate((sel) => {
    const fuera: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>("main *, header *"))) {
      if (el.matches(sel) || el.closest(sel) || el.closest("label, [hidden], .leaflet-container")) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const clase = typeof el.className === "string" ? el.className : el.getAttribute("class") ?? "";
      const motivo =
        getComputedStyle(el).cursor === "pointer" ? "cursor de mano" : /(^|\s)hover:/.test(clase) ? "cambia con el mouse" : clase.includes("lucide-chevron-right") ? "chevron" : null;
      if (!motivo) continue;
      const contenedor = el.closest("li, div, section") as HTMLElement | null;
      fuera.push(`${motivo}: «${(contenedor?.textContent ?? el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 50)}»`);
    }
    return Array.from(new Set(fuera)).slice(0, 15);
  }, SELECTOR);
}

const ESTILO = (el: Element) => {
  const s = getComputedStyle(el);
  return [s.backgroundColor, s.color, s.borderColor, s.boxShadow, s.textDecorationLine, s.textDecorationThickness, s.opacity, s.transform, s.filter, s.outlineStyle].join("|");
};

async function cambiaConMouse(page: Page, i: number): Promise<boolean | undefined> {
  const loc = page.locator(`[data-qa-inv="${i}"]`);
  try {
    await loc.scrollIntoViewIfNeeded({ timeout: 1500 });
    const antes = await loc.evaluate(ESTILO);
    await loc.hover({ timeout: 1500, force: true });
    await page.waitForTimeout(180);
    const despues = await loc.evaluate((el) => {
      const s = getComputedStyle(el);
      // También cuenta un hijo que cambia (ícono, texto subrayado).
      const hijos = Array.from(el.querySelectorAll("*")).slice(0, 6).map((h) => getComputedStyle(h).backgroundColor + getComputedStyle(h).textDecorationLine + getComputedStyle(h).color).join();
      return [s.backgroundColor, s.color, s.borderColor, s.boxShadow, s.textDecorationLine, s.textDecorationThickness, s.opacity, s.transform, s.filter, s.outlineStyle].join("|") + "#" + hijos;
    });
    await page.mouse.move(0, 0);
    await page.waitForTimeout(120);
    const base = await loc.evaluate((el) => {
      const s = getComputedStyle(el);
      const hijos = Array.from(el.querySelectorAll("*")).slice(0, 6).map((h) => getComputedStyle(h).backgroundColor + getComputedStyle(h).textDecorationLine + getComputedStyle(h).color).join();
      return [s.backgroundColor, s.color, s.borderColor, s.boxShadow, s.textDecorationLine, s.textDecorationThickness, s.opacity, s.transform, s.filter, s.outlineStyle].join("|") + "#" + hijos;
    });
    void antes;
    return base !== despues;
  } catch {
    return undefined;
  }
}

async function cambiaAlApretar(page: Page, i: number): Promise<boolean | undefined> {
  const loc = page.locator(`[data-qa-inv="${i}"]`);
  try {
    await loc.scrollIntoViewIfNeeded({ timeout: 1500 });
    const caja = await loc.boundingBox();
    if (!caja) return undefined;
    const antes = await loc.evaluate(ESTILO);
    await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(90);
    const durante = await loc.evaluate(ESTILO);
    // Se suelta afuera: no hay clic.
    await page.mouse.move(2, 2);
    await page.mouse.up();
    return antes !== durante;
  } catch {
    await page.mouse.up().catch(() => undefined);
    return undefined;
  }
}

/** Recorre con Tab y anota los elementos que reciben el foco sin que se vea. */
async function focoInvisible(page: Page): Promise<{ paradas: number; sinFoco: string[] }> {
  await page.mouse.click(1, 1).catch(() => undefined);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const sinFoco: string[] = [];
  const vistos = new Set<string>();
  let paradas = 0;
  for (let k = 0; k < 70; k++) {
    await page.keyboard.press("Tab");
    const r = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      const visible = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow !== "none" && s.boxShadow !== "");
      const dentro = el.closest("form:focus-within, [class*='focus-within']") !== null;
      const id = el.tagName + (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40);
      return { id, visible: visible || dentro, texto: `${el.tagName.toLowerCase()} «${(el.getAttribute("aria-label") ?? el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40)}»` };
    });
    if (!r) continue;
    if (vistos.has(r.id)) break;
    vistos.add(r.id);
    paradas++;
    if (!r.visible) sinFoco.push(r.texto);
  }
  return { paradas, sinFoco };
}

test.describe.configure({ mode: "parallel" });

for (const t of TAM) {
  for (const rol of ["duenio", "empleado"] as const) {
    test(`inventario · ${rol} · ${t.nombre}`, async ({ browser }) => {
      test.setTimeout(1_800_000);
      mkdirSync(SALIDA, { recursive: true });
      const d = leerDatos();
      const ctx = await nuevoContexto(browser, t);
      const page = await ctx.newPage();
      const consola = escucharConsola(page);
      const fallidos: string[] = [];
      page.on("requestfailed", (r) => {
        if (!/_rsc|__nextjs|favicon|\.(png|jpg)$/.test(r.url())) fallidos.push(`${r.failure()?.errorText ?? "falló"} ${r.url().slice(0, 120)}`);
      });
      page.on("response", (r) => {
        if (r.status() >= 500 || (r.status() >= 400 && r.status() !== 404 && !r.url().includes("/auth/"))) fallidos.push(`${r.status()} ${r.url().slice(0, 120)}`);
      });
      await entrarComo(page, rol);
      const resultado: Record<string, unknown> = {};
      for (const [nombre, ruta, roles] of PANTALLAS) {
        if (!roles.includes(rol)) continue;
        consola.length = 0;
        fallidos.length = 0;
        const t0 = Date.now();
        await page.goto(ruta(d));
        await pasarClave(page, rol);
        await esperarQuieta(page);
        const carga = Date.now() - t0;
        const elementos = await listar(page);
        const muestra = elementos.filter((e) => !e.desactivado).slice(0, 30);
        for (const e of muestra) {
          if (t.celu) e.apretar = await cambiaAlApretar(page, e.i);
          else e.hover = await cambiaConMouse(page, e.i);
        }
        const foco = t.celu ? null : await focoInvisible(page);
        resultado[nombre] = {
          url: page.url().replace("http://localhost:3100", ""),
          cargaMs: carga,
          total: elementos.length,
          chicos: elementos.filter((e) => e.ancho < 44 || e.alto < 44).map((e) => `${e.tipo} «${e.texto}» ${e.ancho}×${e.alto}`),
          sinCursor: elementos.filter((e) => !e.desactivado && e.cursor !== "pointer" && !e.tipo.startsWith("select")).map((e) => `${e.tipo} «${e.texto}» (${e.cursor})`),
          sinHover: t.celu ? undefined : muestra.filter((e) => e.hover === false).map((e) => `${e.tipo} «${e.texto}»`),
          sinEfectoAlApretar: t.celu ? muestra.filter((e) => e.apretar === false).map((e) => `${e.tipo} «${e.texto}»`) : undefined,
          desactivados: elementos.filter((e) => e.desactivado).map((e) => `${e.tipo} «${e.texto}»`),
          focoInvisible: foco?.sinFoco,
          paradasTab: foco?.paradas,
          pareceYNoEs: await pareceYNoEs(page),
          consola: [...consola],
          requestsFallidos: [...fallidos],
          elementos: elementos.map((e) => `${e.tipo} «${e.texto}» ${e.ancho}×${e.alto}${e.desactivado ? " (desactivado)" : ""}`),
        };
        if (t.nombre === "celu390" || t.nombre === "compu1280") {
          await page.screenshot({ path: `${SALIDA}/${rol}-${t.nombre}-${nombre}.png`, fullPage: true }).catch(() => undefined);
        }
        writeFileSync(`${SALIDA}/inventario-${rol}-${t.nombre}.json`, JSON.stringify(resultado, null, 2));
      }
      writeFileSync(`${SALIDA}/inventario-${rol}-${t.nombre}.json`, JSON.stringify(resultado, null, 2));
      await ctx.close();
    });
  }
}
