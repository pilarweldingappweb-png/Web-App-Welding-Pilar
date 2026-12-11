import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { DUENIO, entrarYCrearClave } from "./ayuda";

/** Pulido (Fase 8): desbordes de 1440 a 320 px (9.5), accesibilidad con axe, letra grande (9.15) e Inicio sin scroll. */

const PANTALLAS = ["/", "/tubos", "/clientes", "/cobros", "/cobros?ver=deben", "/avisos", "/recorrido", "/mapa", "/tandas", "/camion", "/configuracion"];

/** Elementos que se salen del ancho de la ventana (lo que puede deslizarse de costado, como las tablas, no cuenta). */
async function desbordes(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const ancho = document.documentElement.clientWidth;
    const fuera: string[] = [];
    if (document.documentElement.scrollWidth > ancho + 1) fuera.push(`página (${document.documentElement.scrollWidth}px)`);
    for (const el of Array.from(document.querySelectorAll<HTMLElement>("main *"))) {
      if (el.closest(".overflow-x-auto, .leaflet-container, [hidden], [aria-hidden='true']")) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > ancho + 1) fuera.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} «${(el.textContent ?? "").trim().slice(0, 30)}»`);
    }
    return fuera.slice(0, 5);
  });
}

async function esperarPantalla(page: Page, ruta: string) {
  await page.goto(ruta);
  await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true }).first()).toBeVisible();
  await page.waitForLoadState("networkidle").catch(() => undefined);
}

test.describe("pulido", () => {
  test.setTimeout(240_000);

  test("9.5 · de 1440 a 320 px nada se sale de la pantalla", async ({ page, isMobile }) => {
    test.skip(isMobile, "Se prueba una vez, cambiando el ancho");
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    for (const ancho of [1440, 1024, 390, 320]) {
      await page.setViewportSize({ width: ancho, height: 900 });
      for (const ruta of PANTALLAS) {
        await esperarPantalla(page, ruta);
        expect(await desbordes(page), `${ruta} a ${ancho}px`).toEqual([]);
      }
    }
  });

  test("9.15 · con letra grande, a 390 px, nada se sale", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Se prueba en el celu");
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.evaluate(() => localStorage.setItem("wp-letra", "grande"));
    for (const ruta of PANTALLAS) {
      await esperarPantalla(page, ruta);
      expect(await page.evaluate(() => document.documentElement.dataset.letra)).toBe("grande");
      expect(await desbordes(page), `${ruta} con letra grande`).toEqual([]);
    }
  });

  test("Inicio del dueño entra en 844 px de alto sin scroll", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Se prueba en el celu");
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await expect(page.getByRole("heading", { name: "Tus tubos", exact: false })).toBeVisible();
    const alto = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(alto).toBeLessThanOrEqual(844);
  });

  test("accesibilidad: sin problemas graves de axe en las pantallas principales", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    for (const ruta of PANTALLAS) {
      await esperarPantalla(page, ruta);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).exclude(".leaflet-container").analyze();
      const graves = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(
        graves.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`),
        ruta,
      ).toEqual([]);
    }
  });
});
