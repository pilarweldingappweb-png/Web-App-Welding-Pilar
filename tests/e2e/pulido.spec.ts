import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./base";
import { clienteAdmin } from "../rls/ayuda";
import { DUENIO, entrarYCrearClave, pagoEnPasos } from "./ayuda";
import { PANTALLAS, TODAS } from "./rutas";

/** Pulido (Fase 8): desbordes de 1440 a 320 px (9.5), accesibilidad con axe, letra grande (9.15) e Inicio sin scroll. */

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

  test("Inicio del dueño: «Para hoy» entra sobre el menú, con la barra del navegador visible (390 × 664 y 375 × 667)", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Se prueba en el celu");
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await expect(page.getByRole("heading", { name: "Tus tubos", exact: false })).toBeVisible();
    for (const v of [{ width: 390, height: 664 }, { width: 375, height: 667 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(v);
      await page.evaluate(() => window.scrollTo(0, 0));
      const m = await page.evaluate(() => {
        // El saludo cambia con la hora: se mide siempre con el más largo, para que el test no dependa de cuándo corre.
        const saludo = document.querySelector("[data-inicio-celu] h1")!;
        saludo.textContent = saludo.textContent!.replace(/^(Buen día|Buenas tardes|Buenas noches)/, "Buenas noches");
        // Benchmarking UX 1.3: lo que tiene que entrar sin scroll es «Para hoy»; "Tus tubos" puede quedar abajo.
        const ultimo = document.querySelector("[data-inicio-celu] [aria-labelledby='para-hoy-celu']")!.getBoundingClientRect();
        // El menú de abajo (el de la compu está oculto en el celu).
        const nav = Array.from(document.querySelectorAll('nav[aria-label="Menú principal"]')).find((n) => n.getBoundingClientRect().height > 0)!;
        const menu = nav.getBoundingClientRect();
        const escanear = nav.querySelector('a[href="/escanear"]')!.getBoundingClientRect();
        return { ultimo: ultimo.bottom, menu: menu.top, escanear: escanear.top };
      });
      // «Para hoy» queda arriba del menú y del botón central que sobresale.
      expect(m.ultimo, `${v.width}×${v.height}: tapado por el menú`).toBeLessThanOrEqual(m.menu);
      expect(m.ultimo, `${v.width}×${v.height}: tapado por el botón Escanear`).toBeLessThanOrEqual(m.escanear);
    }
  });

  test("QA 13/12 · celus chicos y tablet: nada cortado con «…», recuadros 2 × 2 y en tablet el Inicio del celu", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Se prueba en el celu");
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.setViewportSize({ width: 320, height: 640 });
    await expect(page.getByRole("heading", { name: "Tus tubos", exact: false })).toBeVisible();
    const chico = await page.evaluate(() => {
      const celu = document.querySelector("[data-inicio-celu]")!;
      const cortados = Array.from(celu.querySelectorAll("span, p, h1, h2, a")).filter((el) => {
        const e = el as HTMLElement;
        return getComputedStyle(e).textOverflow === "ellipsis" && e.scrollWidth > e.clientWidth + 1;
      });
      const grilla = celu.querySelector("[data-inicio-ultimo] .grid")!;
      return { cortados: cortados.map((e) => e.textContent), columnas: getComputedStyle(grilla).gridTemplateColumns.split(" ").length };
    });
    expect(chico.cortados).toEqual([]);
    // Taller claro: la fila de números pasa a 3 columnas (3 + 2) debajo de 360 px.
    expect(chico.columnas).toBe(3);
    // Debajo de "Tus tubos", los últimos movimientos ("Para atender" solo si hay algo que "Para hoy" no dice).
    await expect(page.locator("[data-inicio-celu]").getByRole("heading", { name: "Últimos movimientos" })).toBeAttached();

    // Tablet: hasta 1023 px, el Inicio del celu (con "Para hoy" y "Mi camión"); los movimientos como lista.
    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(page.locator("[data-inicio-celu]")).toBeVisible();
    await expect(page.locator("[data-inicio-celu]").getByRole("heading", { name: "Para hoy" })).toBeVisible();
    await expect(page.locator("[data-inicio-celu]").getByRole("link", { name: /Camión/ })).toBeVisible();
    await expect(page.locator("[data-inicio-celu] table")).toHaveCount(0);
  });

  test("QA 13/12 · sin scroll de costado y el logo nunca partido (320 a 1280 px, letra normal y grande)", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Basta una vez");
    test.setTimeout(120_000);
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    for (const letra of ["normal", "grande"]) {
      await page.evaluate((l) => localStorage.setItem("wp-letra", l), letra);
      for (const ancho of [320, 360, 375, 390, 430, 768, 1280]) {
        await page.setViewportSize({ width: ancho, height: 800 });
        await page.goto("/");
        await expect(page.getByRole("heading", { name: /Buen/ }).first()).toBeVisible();
        const m = await page.evaluate(() => {
          const logo = Array.from(document.querySelectorAll("header span")).find((s) => s.textContent?.trim() === "Welding Pilar") as HTMLElement | undefined;
          const visible = logo && logo.getBoundingClientRect().width > 2;
          const alto = logo?.getBoundingClientRect().height ?? 0;
          const renglon = logo ? parseFloat(getComputedStyle(logo).lineHeight) || parseFloat(getComputedStyle(logo).fontSize) * 1.3 : 0;
          return { costado: document.documentElement.scrollWidth - window.innerWidth, visible, partido: Boolean(visible && alto > renglon * 1.5) };
        });
        expect(m.costado, `${ancho} px, letra ${letra}: scroll de costado`).toBeLessThanOrEqual(0);
        expect(m.partido, `${ancho} px, letra ${letra}: el logo se parte`).toBe(false);
      }
    }
    await page.evaluate(() => localStorage.setItem("wp-letra", "normal"));
  });

  test("QA 13/12 · el cron diario borra los avisos vistos de más de 90 días", async ({ request, isMobile }) => {
    test.skip(isMobile, "Basta una vez");
    const admin = clienteAdmin();
    const { data: u } = await admin.from("profiles").select("id").eq("rol", "duenio").limit(1).single();
    const clave = `cron|${Date.now()}`;
    const { error } = await admin.from("avisos_vistos").insert([
      { usuario_id: u!.id, aviso_clave: `${clave}|viejo`, visto_en: "2020-01-01T00:00:00Z" },
      { usuario_id: u!.id, aviso_clave: `${clave}|nuevo`, visto_en: new Date().toISOString() },
    ]);
    expect(error).toBeNull();
    const r = await request.get("/api/salud", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
    expect(r.status()).toBe(200);
    const { data } = await admin.from("avisos_vistos").select("aviso_clave").like("aviso_clave", `${clave}%`);
    expect(data?.map((d) => d.aviso_clave)).toEqual([`${clave}|nuevo`]);
    await admin.from("avisos_vistos").delete().like("aviso_clave", `${clave}%`);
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
      await pagoEnPasos(page, { importe: "4321" });
      await context.setOffline(true);
      // El cliente no debe nada: primero pide confirmar el saldo a favor.
      await page.getByRole("button", { name: "Guardar pago" }).click();
      await page.getByRole("button", { name: "Guardar igual" }).click();
      await expect(page.getByRole("alert").filter({ hasText: "Sin conexión" })).toBeVisible({ timeout: 8_000 });
      await expect(page.getByText("$4.321")).toBeVisible();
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
