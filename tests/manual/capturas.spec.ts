import { test, type Page } from "@playwright/test";
import { DUENIO, entrarYCrearClave } from "../e2e/ayuda";
import { IDS } from "../rls/ayuda";

/** Saca las capturas del manual a 390×844 (docs/manual/). No es un test: no se corre con los demás. */

const TUBO = "00000000-0000-4000-c000-000000000001";

async function foto(page: Page, nombre: string) {
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `docs/manual/${nombre}.png` });
}

test("capturas del manual", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/login");
  await foto(page, "01-entrar");
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  await page.getByRole("heading", { name: /Tus tubos/ }).waitFor();
  await foto(page, "02-inicio");
  await page.goto(`/tubos/${TUBO}/accion`);
  await foto(page, "03-que-haces");
  await page.goto("/visita/cliente");
  await foto(page, "04-donde-lo-dejas");
  await page.goto(`/tubos/${TUBO}`);
  await foto(page, "05-hoja-de-vida");
  await page.goto(`/clientes/${IDS.glo}?ver=cuenta`);
  await foto(page, "06-cuenta-corriente");
  await page.goto(`/clientes/${IDS.glo}/factura`);
  await foto(page, "07-cargar-factura");
  await page.goto(`/clientes/${IDS.glo}/pago`);
  await foto(page, "08-cargar-pago");
  await page.goto("/cobros");
  await foto(page, "09-cobro-del-mes");
  await page.goto("/avisos");
  await foto(page, "10-avisos");
  await page.goto("/tubos");
  await foto(page, "11-buscar-tubo");
  await page.goto("/");
  await page.getByRole("button", { name: "Menú", exact: true }).click();
  await foto(page, "13-menu");
  await page.keyboard.press("Escape");
  await page.goto("/recorrido");
  await foto(page, "14-recorrido");
  await page.goto(`/clientes/${IDS.glo}/editar`);
  await foto(page, "15-editar-cliente");
  await page.goto("/clave");
  await foto(page, "12-clave");
});
