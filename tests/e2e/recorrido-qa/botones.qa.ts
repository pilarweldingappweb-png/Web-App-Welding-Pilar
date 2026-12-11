import { writeFileSync } from "node:fs";
import { test, type Page } from "@playwright/test";
import { CARPETA, TAMANOS, entrarComo, escucharConsola, esperarQuieta, leerDatos, nuevoContexto, pasarClave, type Rol } from "./ayuda-qa";
import type { DatosQA } from "./datos-qa";

/**
 * §4.1 de docs/prompt-qa-entrega.md: en cada pantalla y rol, todo lo tocable hace algo.
 * Links internos: se piden y tienen que responder sin error. Links externos: formato correcto.
 * Botones: se tocan uno por uno y algo tiene que cambiar (pantalla, hoja, diálogo, texto o dirección).
 * Los que guardan o cierran algo no se tocan acá: los cubren los e2e funcionales (flujo, cuenta, cobros…).
 */

const SEED = { tubo: "00000000-0000-4000-c000-000000000001", glo: "00000000-0000-4000-b000-000000000001" };
const NO_TOCAR = /guardar|confirmar|cerrar el día|terminar|enviar|cerrar sesión|salir|subir|bajar|quitar|anular|rechazar|desactivar|dar de baja|borrar|entrar|seguir/i;

const PANTALLAS: Array<[string, (d: DatosQA) => string, Rol[]]> = [
  ["inicio", () => "/", ["duenio", "empleado"]],
  ["escanear", () => "/escanear", ["duenio", "empleado"]],
  ["tubos", () => "/tubos", ["duenio", "empleado"]],
  ["tubo-ficha", () => `/tubos/${SEED.tubo}`, ["duenio", "empleado"]],
  ["tubo-accion", () => `/tubos/${SEED.tubo}/accion`, ["duenio", "empleado"]],
  ["tubo-nuevo", () => "/tubos/nuevo", ["duenio"]],
  ["visita-cliente", () => `/visita/cliente?tubo=${SEED.tubo}`, ["duenio", "empleado"]],
  ["clientes", () => "/clientes", ["duenio", "empleado"]],
  ["cliente-largo", (d) => `/clientes/${d.largo}`, ["duenio", "empleado"]],
  ["cliente-largo-cuenta", (d) => `/clientes/${d.largo}?ver=cuenta`, ["duenio"]],
  ["cliente-vacio", (d) => `/clientes/${d.vacio}`, ["duenio"]],
  ["cliente-nuevo", () => "/clientes/nuevo", ["duenio"]],
  ["factura", (d) => `/clientes/${d.largo}/factura`, ["duenio"]],
  ["pago", (d) => `/clientes/${d.largo}/pago`, ["duenio", "empleado"]],
  ["cobros-mes", () => "/cobros", ["duenio"]],
  ["cobros-deben", () => "/cobros?ver=deben", ["duenio"]],
  ["cobros-confirmar", () => "/cobros?ver=confirmar", ["duenio"]],
  ["avisos", () => "/avisos", ["duenio", "empleado"]],
  ["recorrido", () => "/recorrido", ["duenio"]],
  ["mapa", () => "/mapa", ["duenio"]],
  ["tandas", () => "/tandas", ["duenio"]],
  ["tanda-nueva", () => "/tandas/nueva", ["duenio"]],
  ["camion", () => "/camion", ["duenio", "empleado"]],
  ["camion-cargar", () => "/camion/cargar", ["duenio", "empleado"]],
  ["remito", (d) => `/remitos/${d.remito}`, ["duenio"]],
  ["configuracion", () => "/configuracion", ["duenio"]],
  ["usuarios", () => "/configuracion/usuarios", ["duenio"]],
];

/** Rutas del dueño que el empleado no puede ver (§7, prueba 7.9). */
const SOLO_DUENIO = (d: DatosQA) => [
  "/cobros",
  "/cobros?ver=deben",
  "/configuracion",
  "/configuracion/usuarios",
  "/tandas",
  "/tandas/nueva",
  "/mapa",
  "/recorrido",
  "/tubos/nuevo",
  "/clientes/nuevo",
  `/clientes/${d.largo}?ver=cuenta`,
  `/clientes/${d.largo}/factura`,
  `/remitos/${d.remito}`,
];

async function huella(page: Page) {
  return page.evaluate(() => {
    const visible = (e: Element) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden";
    };
    const nombre = (e: Element) => (e.getAttribute("aria-label") ?? e.textContent ?? "").trim().slice(0, 30);
    return {
      url: location.pathname + location.search + location.hash,
      dialogos: Array.from(document.querySelectorAll("[role=dialog], dialog[open]")).filter(visible).length,
      texto: document.body.innerText.length,
      seleccion: Array.from(document.querySelectorAll("[aria-expanded=true], [aria-selected=true], [aria-pressed=true], [aria-checked=true], :checked, [aria-current=true]"))
        .map(nombre)
        .join("|"),
      letra: document.documentElement.dataset.letra ?? "",
    };
  });
}

for (const rol of ["duenio", "empleado"] as const) {
  test(`botones y links · ${rol}`, async ({ browser }) => {
    test.setTimeout(1_800_000);
    const d = leerDatos();
    const ctx = await nuevoContexto(browser, TAMANOS[0]!);
    const page = await ctx.newPage();
    const consola = escucharConsola(page);
    await entrarComo(page, rol);
    const informe: Record<string, unknown> = {};
    for (const [nombre, ruta, roles] of PANTALLAS) {
      if (!roles.includes(rol)) continue;
      const url = ruta(d);
      await page.goto(url);
      await pasarClave(page, rol);
      await esperarQuieta(page);
      const links = await page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]"))
          .filter((a) => a.offsetParent !== null && !a.closest(".leaflet-container"))
          .map((a) => ({ href: a.getAttribute("href") ?? "", texto: (a.getAttribute("aria-label") ?? a.textContent ?? "").trim().slice(0, 40) })),
      );
      const linksMal: string[] = [];
      for (const l of links) {
        if (/^(https?:)?\/\//.test(l.href) && !l.href.includes("localhost")) {
          const bien = /^https:\/\/(wa\.me\/\d{12,13}(\?text=.+)?|api\.whatsapp\.com|www\.google\.com\/maps|maps\.google\.com|www\.openstreetmap\.org)/.test(l.href);
          if (!bien) linksMal.push(`externo raro «${l.texto}» ${l.href.slice(0, 80)}`);
          continue;
        }
        if (/^(tel|mailto):/.test(l.href)) {
          if (!/^tel:\+?\d{8,15}$|^mailto:.+@.+/.test(l.href)) linksMal.push(`teléfono o mail mal armado «${l.texto}» ${l.href}`);
          continue;
        }
        if (l.href.startsWith("#")) continue;
        const r = await page.request.get(new URL(l.href, page.url()).toString(), { maxRedirects: 5 }).catch(() => null);
        if (!r || r.status() >= 400) linksMal.push(`link roto «${l.texto}» ${l.href} → ${r?.status() ?? "sin respuesta"}`);
      }
      const botones = await page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLElement>("button, [role=button], [role=tab], summary"))
          .filter((b) => b.offsetParent !== null && !b.closest(".leaflet-container") && !(b as HTMLButtonElement).disabled)
          .map((b) => (b.getAttribute("aria-label") ?? b.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 50)),
      );
      const muertos: string[] = [];
      const noTocados: string[] = [];
      let tocados = 0;
      for (let i = 0; i < botones.length; i++) {
        const nombreBoton = botones[i] ?? "";
        if (NO_TOCAR.test(nombreBoton)) {
          noTocados.push(nombreBoton);
          continue;
        }
        if (page.url() !== new URL(url, page.url()).toString()) {
          await page.goto(url);
          await pasarClave(page, rol);
          await esperarQuieta(page);
        }
        const objetivo = page
          .locator("button, [role=button], [role=tab], summary")
          .filter({ visible: true })
          .filter({ hasNot: page.locator(".leaflet-container") })
          .nth(i);
        if (!(await objetivo.count())) continue;
        const antes = await huella(page);
        const popup = page.waitForEvent("popup", { timeout: 1500 }).catch(() => null);
        const descarga = page.waitForEvent("download", { timeout: 1500 }).catch(() => null);
        await objetivo.click({ timeout: 3_000 }).catch(() => undefined);
        await page.waitForTimeout(600);
        const [p, dl] = await Promise.all([popup, descarga]);
        const despues = await huella(page).catch(() => antes);
        tocados++;
        const cambio = p || dl || JSON.stringify(antes) !== JSON.stringify(despues);
        if (!cambio) muertos.push(nombreBoton);
        await p?.close();
        if (despues.dialogos > antes.dialogos) await page.keyboard.press("Escape");
        if (despues.letra !== antes.letra) await objetivo.click().catch(() => undefined);
      }
      informe[nombre] = { links: links.length, botones: botones.length, tocados, linksMal, muertos, noTocados: [...new Set(noTocados)] };
    }
    if (rol === "empleado") {
      const directas: Record<string, string> = {};
      for (const r of SOLO_DUENIO(d)) {
        await page.goto(r);
        await pasarClave(page, rol);
        await esperarQuieta(page);
        const texto = await page.locator("main").innerText().catch(() => "");
        directas[r] = `${new URL(page.url()).pathname}${new URL(page.url()).search}${/\$\s?\d/.test(texto) ? " · ¡MUESTRA MONTOS!" : ""}`;
      }
      informe.urlDirecta = directas;
    }
    informe.consola = [...consola];
    writeFileSync(`${CARPETA.resultados}/botones-${rol}.json`, JSON.stringify(informe, null, 2));
    await ctx.close();
  });
}
