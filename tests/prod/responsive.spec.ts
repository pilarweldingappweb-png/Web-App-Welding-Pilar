import { mkdirSync, writeFileSync } from "node:fs";
import { revisar } from "../e2e/recorrido-qa/ayuda-qa";
import { cliente, expect, ir, test, tubo, type Rol } from "./ayuda";

/**
 * Parte 6 · Cada pantalla en cada tamaño: sin scroll de costado, sin palabras partidas, tocables de 44 px,
 * texto de 14 px. Guarda captura y hallazgos en test-results-prod/auditoria/<proyecto>/. Solo mira.
 * En el proyecto mobile repite en 375×667, 360×780 y 430×932; en desktop, en 1440×900 y 1024×768.
 */
const RUTAS_DUENIO = () => [
  "/", "/escanear", "/tubos", `/tubos/${tubo(11)}`, `/tubos/${tubo(11)}/accion`, `/tubos/${tubo(8)}/accion`, "/tubos/nuevo",
  "/clientes", `/clientes/${cliente(1)}`, `/clientes/${cliente(1)}?ver=cuenta`, `/clientes/${cliente(5)}`, `/clientes/${cliente(3)}`,
  "/clientes/nuevo", `/clientes/${cliente(1)}/editar`, `/clientes/${cliente(4)}/pago`, `/clientes/${cliente(4)}/factura`, "/clientes/importar",
  `/visita/cliente?tubo=${tubo(1)}`,
  "/recorrido", "/mapa", "/avisos", "/cobros", "/cobros?ver=deben", "/cobros?ver=confirmar", "/tandas", "/tandas/nueva", "/camion", "/camion/cargar",
  "/configuracion", "/configuracion/usuarios", "/configuracion/precios", "/configuracion/avisos", "/configuracion/negocio",
  "/configuracion/alquiler", "/configuracion/gases",
];
const RUTAS_EMPLEADO = () => ["/", "/escanear", "/camion", "/avisos", "/recorrido", `/clientes/${cliente(1)}`];
const EXTRA: Record<string, { w: number; h: number }[]> = {
  mobile: [{ w: 375, h: 667 }, { w: 360, h: 780 }, { w: 430, h: 932 }],
  desktop: [{ w: 1440, h: 900 }, { w: 1024, h: 768 }],
  tablet: [{ w: 1024, h: 768 }],
};

/**
 * Scroll: cuántas pantallas mide la página y qué cajas tienen scroll propio (con su alto y el de su contenido).
 * "Scroll infinito" = página de más de 4 pantallas de alto.
 */
async function medirScroll(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const vh = window.innerHeight;
    const alto = document.documentElement.scrollHeight;
    const cajas: string[] = [];
    for (const el of Array.from(document.body.querySelectorAll<HTMLElement>("*"))) {
      if (el.closest(".leaflet-container")) continue;
      const oy = getComputedStyle(el).overflowY;
      if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1 && el.clientHeight > 0) {
        const id = el.id ? "#" + el.id : "";
        const cl = typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
        cajas.push(el.tagName.toLowerCase() + id + cl + " " + el.clientHeight + "/" + el.scrollHeight);
      }
    }
    return { pantallas: Math.round((alto / vh) * 10) / 10, alto, cajas };
  });
}

/** Palabras partidas entre dos renglones (sílabas cortadas). */
async function palabrasPartidas(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n && out.length < 15; n = w.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest(".leaflet-container, .sr-only, script, style, [hidden]")) continue;
      const t = n.textContent ?? "";
      for (const m of t.matchAll(/[\p{L}\p{N}]{5,}/gu)) {
        const r = document.createRange();
        r.setStart(n, m.index!);
        r.setEnd(n, m.index! + m[0].length);
        const tops = new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top)));
        if (tops.size > 1) out.push(m[0]);
      }
    }
    return out;
  });
}

async function auditar(page: import("@playwright/test").Page, rol: Rol, rutas: string[], carpeta: string, conAxe: boolean) {
  mkdirSync(carpeta, { recursive: true });
  const informe: Record<string, unknown> = {};
  for (const ruta of rutas) {
    await ir(page, ruta, rol);
    await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => undefined);
    await page.waitForTimeout(500);
    const r = await revisar(page, conAxe);
    const partidas = await palabrasPartidas(page);
    const scroll = await medirScroll(page);
    const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    const nombre = `${rol}${ruta.replace(/[0-9a-f-]{36}/g, "ID").replace(/[/?=]/g, "_")}`;
    await page.screenshot({ path: `${carpeta}/${nombre}.png`, fullPage: true });
    informe[ruta.replace(/[0-9a-f-]{36}/g, ":id")] = { ...r, partidas, scroll, scrollLargo: scroll.pantallas > 4, scrollCostado: sw > cw ? `${sw} > ${cw}` : null };
    expect.soft(sw, `${ruta}: scroll de costado`).toBeLessThanOrEqual(cw);
  }
  writeFileSync(`${carpeta}/informe-${rol}.json`, JSON.stringify(informe, null, 2));
}

for (const rol of ["duenio", "empleado"] as const) {
  test.describe(rol, () => {
    test.use({ rol });
    test(`pantallas del ${rol}`, async ({ page }, info) => {
      test.setTimeout(900_000);
      const rutas = rol === "duenio" ? RUTAS_DUENIO() : RUTAS_EMPLEADO();
      const vp = page.viewportSize()!;
      await auditar(page, rol, rutas, `.qa-prod/auditoria/${info.project.name}-${vp.width}x${vp.height}`, true);
      for (const t of EXTRA[info.project.name] ?? []) {
        await page.setViewportSize({ width: t.w, height: t.h });
        await auditar(page, rol, rutas, `.qa-prod/auditoria/${info.project.name}-${t.w}x${t.h}`, false);
      }
    });
  });
}

test("letra grande", async ({ page }, info) => {
  test.skip(!["mobile", "mobile-chico", "desktop"].includes(info.project.name), "320, 390 y 1280");
  test.setTimeout(600_000);
  await page.addInitScript(() => localStorage.setItem("wp-letra", "grande"));
  const vp = page.viewportSize()!;
  await auditar(page, "duenio", RUTAS_DUENIO(), `.qa-prod/auditoria/letra-${vp.width}x${vp.height}`, false);
  if (info.project.name === "mobile") {
    await page.setViewportSize({ width: 375, height: 667 });
    await auditar(page, "duenio", RUTAS_DUENIO(), ".qa-prod/auditoria/letra-375x667", false);
  }
});
