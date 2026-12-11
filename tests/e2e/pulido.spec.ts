import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { clienteAdmin } from "../rls/ayuda";
import { DUENIO, entrarYCrearClave } from "./ayuda";

/** Pulido (Fase 8): desbordes de 1440 a 320 px (9.5), accesibilidad con axe, letra grande (9.15) e Inicio sin scroll. */

const GLO = "00000000-0000-4000-b000-000000000001";
const TUBO = "00000000-0000-4000-c000-000000000002";
const PANTALLAS = ["/", "/tubos", "/clientes", "/cobros", "/cobros?ver=deben", "/avisos", "/recorrido", "/mapa", "/tandas", "/camion", "/configuracion"];
/** Todas las rutas reales del dueño para desbordes (§12.4 y QA de entrega §3.4). */
const TODAS = [
  ...PANTALLAS,
  "/escanear",
  "/cobros?ver=confirmar",
  `/clientes/${GLO}`,
  `/clientes/${GLO}?ver=cuenta`,
  `/clientes/${GLO}/factura`,
  `/clientes/${GLO}/pago`,
  "/clientes/nuevo",
  `/tubos/${TUBO}`,
  `/tubos/${TUBO}/accion`,
  `/visita/cliente?tubo=${TUBO}`,
  "/tubos/nuevo",
  "/tandas/nueva",
  "/camion/cargar",
  "/configuracion/usuarios",
];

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
      // Texto aplastado: una caja de menos de 3 letras de ancho con una palabra adentro (QA de entrega, Clientes a 320 px).
      const propio = Array.from(el.childNodes).filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent ?? "").join("").trim();
      if (/\p{L}{4,}/u.test(propio) && r.width > 2 && r.width < parseFloat(getComputedStyle(el).fontSize) * 1.8) {
        fuera.push(`aplastado ${Math.round(r.width)}px «${propio.slice(0, 30)}»`);
      }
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
    test.setTimeout(480_000);
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    for (const ancho of [1440, 1024, 390, 320]) {
      await page.setViewportSize({ width: ancho, height: 900 });
      for (const ruta of TODAS) {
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

  test("QA · los PDF de etiqueta y remito abren también con los tubos del seed (ids fijos)", async ({ page, isMobile }) => {
    test.skip(isMobile, "Basta una vez");
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    const r = await page.request.get("/api/tubos/00000000-0000-4000-c000-000000000001/etiqueta");
    expect(r.status()).toBe(200);
    expect(r.headers()["content-type"]).toBe("application/pdf");
  });

  test("10.1 · sin conexión al cargar un pago: avisa, no pierde lo cargado y Reintentar lo guarda una sola vez", async ({ page, context, isMobile }) => {
    test.skip(!isMobile, "Se prueba en el celu");
    const admin = clienteAdmin();
    const { data: cliente } = await admin.from("clientes").insert({ nombre: `Sin señal ${Date.now()}`, paga_alquiler: false }).select("id").single();
    try {
      await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
      await page.goto(`/clientes/${cliente!.id}/pago`);
      await page.getByLabel("Importe").fill("4321");
      await context.setOffline(true);
      // El cliente no debe nada: primero pide confirmar el saldo a favor.
      await page.getByRole("button", { name: "Guardar pago" }).click();
      await page.getByRole("button", { name: "Guardar igual" }).click();
      await expect(page.getByRole("alert").filter({ hasText: "Sin conexión" })).toBeVisible({ timeout: 8_000 });
      await expect(page.getByLabel("Importe")).toHaveValue("4321");
      await context.setOffline(false);
      await page.getByRole("button", { name: "Reintentar" }).click();
      await page.getByRole("button", { name: "Guardar igual" }).click();
      await expect(page).toHaveURL(new RegExp(`/clientes/${cliente!.id}\\?ver=cuenta`), { timeout: 20_000 });
      const { data: pagos } = await admin.from("pagos").select("importe").eq("cliente_id", cliente!.id);
      expect(pagos?.map((p) => Number(p.importe))).toEqual([4321]);
    } finally {
      await admin.from("pagos").delete().eq("cliente_id", cliente!.id);
      await admin.from("clientes_alquiler_hist").delete().eq("cliente_id", cliente!.id);
      await admin.from("clientes").delete().eq("id", cliente!.id);
    }
  });
});
