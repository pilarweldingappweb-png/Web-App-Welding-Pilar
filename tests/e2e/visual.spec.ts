import { expect, test, type Page } from "./base";
import { DUENIO, EMPLEADO, entrarYCrearClave } from "./ayuda";
import { GLO, PANTALLAS } from "./rutas";

/**
 * "Taller claro" (dic-2026): reglas visuales que se pueden medir.
 * Sin scroll de costado, como mucho una acción naranja y un bloque azul marino por pantalla,
 * botones de 48 px o más, títulos de 2 renglones como mucho a 375 px y el empleado sin montos.
 */

const RUTAS = [...PANTALLAS, `/clientes/${GLO}`, `/clientes/${GLO}?ver=cuenta`, `/clientes/${GLO}/pago`];

async function abrir(page: Page, ruta: string) {
  await page.goto(ruta);
  await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true }).first()).toBeVisible();
  await page.waitForLoadState("networkidle").catch(() => undefined);
}

async function medir(page: Page) {
  return page.evaluate(() => {
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && !el.closest("[hidden], dialog:not([open])");
    };
    const raiz = document.documentElement;
    const primarios = Array.from(document.querySelectorAll('main [data-variant="primary"]')).filter(visible).length;
    // Bloques azul marino (no cuentan los círculos de iniciales ni los puntos chicos).
    const marino = Array.from(document.querySelectorAll("main *")).filter((el) => {
      if (!visible(el)) return false;
      const r = el.getBoundingClientRect();
      return getComputedStyle(el).backgroundColor === "rgb(15, 61, 102)" && r.width * r.height > 6000;
    }).length;
    const chicos = Array.from(document.querySelectorAll<HTMLElement>("main button, main [data-variant]"))
      .filter((el) => visible(el) && !el.closest(".leaflet-container, summary"))
      .filter((el) => el.getBoundingClientRect().height < 47.5)
      .map((el) => `${(el.textContent ?? el.getAttribute("aria-label") ?? "").trim().slice(0, 24)} (${Math.round(el.getBoundingClientRect().height)}px)`);
    const h1 = Array.from(document.querySelectorAll("h1")).find(visible);
    const renglones = h1 ? Math.round(h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight)) : 0;
    return { ancho: raiz.scrollWidth > raiz.clientWidth + 1 ? raiz.scrollWidth : 0, primarios, marino, chicos: chicos.slice(0, 4), renglones };
  });
}

test.describe("Taller claro", () => {
  test("reglas visuales de 320 a 1440 px (dueño)", async ({ page, isMobile }) => {
    test.skip(isMobile, "Se prueba una vez, cambiando el ancho");
    test.setTimeout(480_000);
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    for (const ancho of [320, 375, 390, 1024, 1440]) {
      await page.setViewportSize({ width: ancho, height: 900 });
      for (const ruta of RUTAS) {
        await abrir(page, ruta);
        const m = await medir(page);
        const donde = `${ruta} a ${ancho}px`;
        expect(m.ancho, `${donde}: scroll de costado`).toBe(0);
        expect(m.primarios, `${donde}: acciones naranjas`).toBeLessThanOrEqual(1);
        expect(m.marino, `${donde}: bloques azul marino`).toBeLessThanOrEqual(1);
        expect(m.chicos, `${donde}: botones de menos de 48 px`).toEqual([]);
        if (ancho === 375) expect(m.renglones, `${donde}: renglones del título`).toBeLessThanOrEqual(2);
      }
    }
  });

  test("con letra grande, a 390 px, una sola acción naranja y nada de costado", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Se prueba en el celu");
    test.setTimeout(240_000);
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.evaluate(() => localStorage.setItem("wp-letra", "grande"));
    for (const ruta of RUTAS) {
      await abrir(page, ruta);
      const m = await medir(page);
      expect(m.ancho, `${ruta}: scroll de costado`).toBe(0);
      expect(m.primarios, `${ruta}: acciones naranjas`).toBeLessThanOrEqual(1);
    }
  });

  test("el empleado no ve montos (Inicio, Clientes y la ficha)", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Se prueba en el celu");
    await entrarYCrearClave(page, EMPLEADO.usuario, EMPLEADO.contrasena(), "2468");
    for (const ruta of ["/", "/clientes", `/clientes/${GLO}`]) {
      await abrir(page, ruta);
      const texto = await page.getByRole("main").innerText();
      expect(texto, `${ruta} muestra un monto`).not.toMatch(/\$\s?\d/);
    }
  });
});
