import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { DUENIO, EMPLEADO, entrar, teclear } from "../ayuda";
import { buscarDesbordes } from "../desbordes";
import type { DatosQA } from "./datos-qa";

export const CARPETA = process.env.QA_TESTEO
  ? ({ capturas: "test-results/testeo/visual", resultados: "test-results/testeo/visual" } as const)
  : ({ capturas: "docs/qa", resultados: "docs/qa/resultados" } as const);
export const ARCHIVO_DATOS = "test-results/datos-qa.json";

export const leerDatos = (): DatosQA => JSON.parse(readFileSync(ARCHIVO_DATOS, "utf8")) as DatosQA;

export type Rol = "duenio" | "empleado";
export const CLAVE: Record<Rol, string> = { duenio: "1958", empleado: "2468" };

export type Tamano = { nombre: string; ancho: number; alto: number; celu: boolean; letraGrande?: boolean };
/** QA_TESTEO=1: los tamaños del testeo completo (celu, tablet y compu grande). */
const TAMANOS_TESTEO: Tamano[] = [
  { nombre: "320x568", ancho: 320, alto: 568, celu: true },
  { nombre: "375x667", ancho: 375, alto: 667, celu: true },
  { nombre: "430x932", ancho: 430, alto: 932, celu: true },
  { nombre: "768x1024", ancho: 768, alto: 1024, celu: true },
  { nombre: "1920x1080", ancho: 1920, alto: 1080, celu: false },
  { nombre: "390letra", ancho: 390, alto: 844, celu: true, letraGrande: true },
];

export const TAMANOS: Tamano[] = process.env.QA_TESTEO ? [{ nombre: "390", ancho: 390, alto: 844, celu: true }, ...TAMANOS_TESTEO] : [
  { nombre: "390", ancho: 390, alto: 844, celu: true },
  { nombre: "320", ancho: 320, alto: 640, celu: true },
  { nombre: "1440", ancho: 1440, alto: 900, celu: false },
  { nombre: "1024", ancho: 1024, alto: 768, celu: false },
  { nombre: "390letra", ancho: 390, alto: 844, celu: true, letraGrande: true },
];

export async function nuevoContexto(browser: Browser, t: Tamano): Promise<BrowserContext> {
  return browser.newContext({
    viewport: { width: t.ancho, height: t.alto },
    deviceScaleFactor: 1,
    isMobile: t.celu,
    hasTouch: t.celu,
    locale: "es-AR",
    timezoneId: "America/Argentina/Buenos_Aires",
    baseURL: "http://localhost:3100",
  });
}

/** Entra con usuario, contraseña y clave de 4 números (primer ingreso en el dispositivo). */
export async function entrarComo(page: Page, rol: Rol) {
  const u = rol === "duenio" ? DUENIO : EMPLEADO;
  await entrar(page, u.usuario, u.contrasena());
  await expect(page.getByRole("heading", { name: "Creá tu clave." })).toBeVisible();
  await teclear(page, CLAVE[rol]);
  await page.getByRole("button", { name: "Seguir" }).click();
  await teclear(page, CLAVE[rol]);
  await page.getByRole("button", { name: "Guardar clave" }).click();
  await expect(page).toHaveURL(/\/$/, { timeout: 20_000 });
}

/** Si la app pidió la clave (más de 10 minutos sin tocar nada), la pone. */
export async function pasarClave(page: Page, rol: Rol) {
  if (!/\/clave/.test(page.url())) return;
  await teclear(page, CLAVE[rol]);
  await page.waitForURL((u) => !u.pathname.startsWith("/clave"), { timeout: 20_000 });
}

export async function esperarQuieta(page: Page) {
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
  await page
    .waitForFunction(() => document.querySelectorAll("[aria-busy='true'], [aria-busy=''], .animate-pulse").length === 0, null, {
      timeout: 10_000,
    })
    .catch(() => undefined);
  await page.waitForTimeout(400);
}

export type Hallazgos = {
  desbordes: string[];
  textoChico: string[];
  tocablesChicos: string[];
  naranjas: string[];
  prohibidos: string[];
  fuentes: string[];
  mono: string[];
  consola: string[];
  axe: string[];
  scrollAlto: number;
};

/** Revisa la pantalla tal como está y devuelve lo que no cumple el checklist (docs/prompt-qa-entrega.md §3). */
export async function revisar(page: Page, conAxe: boolean): Promise<Omit<Hallazgos, "consola">> {
  const d = await buscarDesbordes(page);
  const r = await page.evaluate(() => {
    const visible = (el: Element) => {
      const h = el as HTMLElement;
      if (h.closest(".leaflet-container, [hidden], [aria-hidden='true'], dialog:not([open]), .sr-only")) return false;
      const rect = h.getBoundingClientRect();
      const st = getComputedStyle(h);
      return rect.width > 0 && rect.height > 0 && st.visibility !== "hidden" && st.opacity !== "0";
    };
    const textoPropio = (el: Element) =>
      Array.from(el.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent ?? "")
        .join("")
        .trim();
    const corto = (s: string) => s.replace(/\s+/g, " ").slice(0, 40);
    const textoChico = new Set<string>();
    const fuentes = new Set<string>();
    const mono = new Set<string>();
    for (const el of Array.from(document.body.querySelectorAll("*"))) {
      const t = textoPropio(el);
      if (!t || !visible(el)) continue;
      const st = getComputedStyle(el);
      const px = parseFloat(st.fontSize);
      if (px < 14) textoChico.add(`${el.tagName.toLowerCase()} ${px}px «${corto(t)}»`);
      if (!/Atkinson/i.test(st.fontFamily)) fuentes.add(`${st.fontFamily.split(",")[0]} «${corto(t)}»`);
      else if (/Mono/i.test(st.fontFamily)) mono.add(corto(t));
    }
    const tocablesChicos: string[] = [];
    const naranjas: string[] = [];
    const sel = "a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=link], [role=radio], [role=checkbox]";
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
      if (!visible(el)) continue;
      if (el.matches("input[type=file]")) continue;
      const rect = el.getBoundingClientRect();
      const nombre = corto(el.getAttribute("aria-label") ?? el.textContent ?? el.getAttribute("placeholder") ?? el.tagName);
      // El área tocable puede venir del label que envuelve al control (radios y casillas).
      const caja = el.closest("label")?.getBoundingClientRect() ?? rect;
      const alto = Math.max(rect.height, caja.height);
      const ancho = Math.max(rect.width, caja.width);
      if (alto < 43.5 || ancho < 43.5) tocablesChicos.push(`${el.tagName.toLowerCase()} ${Math.round(ancho)}×${Math.round(alto)} «${nombre}»`);
      if (getComputedStyle(el).backgroundColor === "rgb(194, 65, 12)" && el.matches("a, button")) naranjas.push(nombre);
    }
    const texto = document.body.innerText;
    const prohibidos: string[] = [];
    const reglas: Array<[RegExp, string]> = [
      [/\b(undefined|null|NaN|Lorem|TODO|Infinity)\b|\[object Object\]/g, "texto roto"],
      [/\bflota\b/gi, "palabra prohibida"],
      [/\b(Loading|Submit|Cancel|Save|Search|Settings|Dashboard|Welcome|Delete|Edit|Close|Back|Next|Previous|Sign in|Log in|Logout|Retry|Upload|Download|Page not found|This page)\b/g, "inglés"],
      [/\$\s?\d+[.,]\d{2}\b(?!\d)/g, "monto con decimales"],
      [/\$\s?\d{4,}\b/g, "monto sin punto de miles"],
      [/\b\d{4}-\d{2}-\d{2}\b/g, "fecha en formato técnico"],
    ];
    for (const [re, que] of reglas) for (const m of texto.match(re) ?? []) prohibidos.push(`${que}: «${m}»`);
    return {
      textoChico: [...textoChico],
      fuentes: [...fuentes],
      mono: [...mono],
      tocablesChicos: [...new Set(tocablesChicos)],
      naranjas,
      prohibidos: [...new Set(prohibidos)],
      scrollAlto: document.documentElement.scrollHeight,
    };
  });
  let axe: string[] = [];
  if (conAxe) {
    const a = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).exclude(".leaflet-container").analyze();
    axe = a.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
  }
  return {
    desbordes: [...(d.body ? ["la página tiene scroll horizontal"] : []), ...d.elementos.map((e) => `${e.selector} «${e.texto}» ${e.scrollWidth}>${e.clientWidth}`)],
    ...r,
    axe,
  };
}

/** Junta errores y avisos de la consola y errores de la página. */
export function escucharConsola(page: Page): string[] {
  const lista: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") lista.push(`${m.type()}: ${m.text().slice(0, 200)}`);
  });
  page.on("pageerror", (e) => lista.push(`pageerror: ${e.message.slice(0, 200)}`));
  return lista;
}
