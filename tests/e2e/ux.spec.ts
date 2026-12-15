import { expect, test } from "./base";
import { DUENIO, EMPLEADO, entrarYCrearClave } from "./ayuda";
import { buscarTocablesChicos } from "./desbordes";
import { GLO, TODAS } from "./rutas";

/**
 * Benchmarking UX (docs/qa/ux-antes → ux-despues): tamaños de toque, Inicio sin alertas repetidas y "Para hoy"
 * a la vista en 375 × 667. Solo lee: no guarda nada.
 */

test.describe("benchmarking UX", () => {
  test.skip(({ isMobile }) => !isMobile, "Se mide en el celu");
  test.setTimeout(300_000);
  test.use({ viewport: { width: 375, height: 667 } });

  test("rediseño · el Menú se ve en cada pantalla (letra oscura sobre la hoja blanca)", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    for (const ruta of ["/", "/tubos", "/cobros", "/clientes", "/avisos"]) {
      await page.goto(ruta);
      const hoja = page.getByRole("dialog");
      const opcion = hoja.getByRole("link", { name: "Cobros" });
      // Con la pantalla todavía cargando, el primer toque puede no llegar: se reintenta.
      await expect(async () => {
        if (!(await opcion.isVisible())) await page.getByRole("button", { name: "Menú" }).filter({ visible: true }).click();
        await expect(opcion, ruta).toBeVisible({ timeout: 2000 });
      }).toPass({ timeout: 20_000 });
      const colores = await opcion.evaluate((el) => {
        const e = getComputedStyle(el);
        return { letra: e.color, fondo: e.backgroundColor };
      });
      // Nada de blanco sobre blanco (QA 15/12: el estilo de la franja azul se metía en la hoja).
      expect(colores.letra, `${ruta}: letra`).not.toBe("rgb(255, 255, 255)");
      expect(colores.fondo, `${ruta}: fondo`).not.toMatch(/rgba\(255, 255, 255, 0\.0?8\)/);
      await page.keyboard.press("Escape");
      await expect(hoja).toBeHidden();
    }
  });

  test("1.3 · Inicio del dueño: «Para hoy» sin scroll y sin avisos repetidos", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/");
    const paraHoy = page.getByRole("region", { name: "Para hoy" }).filter({ visible: true });
    await expect(paraHoy).toBeVisible();
    const caja = (await paraHoy.boundingBox())!;
    // Visible sin scroll, por encima del menú de abajo (88 px).
    expect(caja.y + caja.height, "«Para hoy» entra en la pantalla").toBeLessThanOrEqual(667 - 88);
    // Ninguna fila de "Para hoy" se repite en la pantalla.
    const filas = await paraHoy.getByRole("listitem").allInnerTexts();
    expect(new Set(filas).size).toBe(filas.length);
    await expect(page.getByRole("heading", { name: "Para atender" }).filter({ visible: true })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: /Tus tubos/ })).toBeVisible();
  });

  test("1.3 · Inicio del empleado: Escanear, tus entregas y cargar un pago", async ({ page }) => {
    await entrarYCrearClave(page, EMPLEADO.usuario, EMPLEADO.contrasena(), "2468");
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Escanear/ }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /Cargar un pago/ })).toBeVisible();
  });

  test("2.5 · pago en 4 pasos: Volver, Cambiar y salir a mitad pregunta (no guarda)", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto(`/clientes/${GLO}/pago`);
    await expect(page.getByText("Paso 1 de 4")).toBeVisible();
    // Sin importe no avanza y dice cómo arreglarlo.
    await page.getByRole("button", { name: "Seguir", exact: true }).click();
    await expect(page.getByText("Paso 1 de 4")).toBeVisible();
    await page.getByLabel("Importe").fill("1.234");
    await page.getByRole("button", { name: "Seguir", exact: true }).click();
    await expect(page.getByRole("heading", { name: "¿Cómo te pagó?" })).toBeFocused();
    await page.getByRole("button", { name: "Volver al paso anterior" }).click();
    await expect(page.getByLabel("Importe")).toHaveValue("1.234");
    await page.getByRole("button", { name: "Seguir", exact: true }).click();
    await page.getByRole("button", { name: "Transferencia", exact: true }).click();
    await page.getByRole("button", { name: "Seguir", exact: true }).click();
    await page.getByRole("button", { name: "No tengo comprobante" }).click();
    await expect(page.getByRole("heading", { name: "Revisá el pago" })).toBeFocused();
    await expect(page.getByText("$1.234")).toBeVisible();
    await expect(page.getByRole("definition").filter({ hasText: "Transferencia" })).toBeVisible();
    // "Cambiar" vuelve al paso y se sigue de nuevo.
    await page.getByRole("button", { name: "Cambiar importe" }).click();
    await expect(page.getByText("Paso 1 de 4")).toBeVisible();
    await page.getByLabel("Importe").fill("2.000");
    for (let i = 0; i < 2; i++) await page.getByRole("button", { name: "Seguir", exact: true }).click();
    await page.getByRole("button", { name: "No tengo comprobante" }).click();
    await expect(page.getByText("$2.000")).toBeVisible();
    // Salir a mitad: pregunta.
    await page.getByRole("link", { name: "Volver" }).first().click();
    const dialogo = page.getByRole("alertdialog", { name: "¿Salís sin guardar el pago?" });
    await expect(dialogo).toBeVisible();
    await dialogo.getByRole("button", { name: "Seguir cargando" }).click();
    await expect(page.getByRole("heading", { name: "Revisá el pago" })).toBeVisible();
  });

  test("3.3 · hojas: Volver y Escape las cierran; con algo escrito, preguntan", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/escanear");
    const abrir = () => page.getByRole("button", { name: /escribir el número grabado/i }).first().click();
    const hoja = page.getByRole("dialog", { name: "Escribí el número grabado" });
    await abrir();
    await expect(hoja).toBeVisible();
    await page.goBack();
    await expect(hoja).toBeHidden();
    await expect(page).toHaveURL(/\/escanear$/);
    await abrir();
    await page.keyboard.press("Escape");
    await expect(hoja).toBeHidden();
    // Con un número escrito, pregunta.
    await abrir();
    await hoja.getByRole("button", { name: "3", exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(hoja.getByText("¿Cerrás sin guardar?")).toBeVisible();
    await hoja.getByRole("button", { name: "Seguir cargando" }).click();
    await expect(hoja).toBeVisible();
    await hoja.getByRole("button", { name: "Cerrar", exact: true }).click();
    await hoja.getByRole("button", { name: "Cerrar igual" }).click();
    await expect(hoja).toBeHidden();
    await expect(page).toHaveURL(/\/escanear$/);
  });

  test("1.4 · todo lo que se toca mide 48 × 48 o más", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    const chicos: string[] = [];
    for (const ruta of TODAS) {
      await page.goto(ruta);
      await page.waitForLoadState("networkidle").catch(() => undefined);
      await expect(page.getByRole("status", { name: "Cargando" })).toHaveCount(0, { timeout: 20_000 }).catch(() => undefined);
      for (const c of await buscarTocablesChicos(page)) chicos.push(`${ruta} · ${c}`);
    }
    expect(chicos, "áreas tocables de menos de 48 × 48 px").toEqual([]);
  });
});
