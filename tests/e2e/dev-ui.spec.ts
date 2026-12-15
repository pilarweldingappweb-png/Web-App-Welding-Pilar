import { expect, test } from "./base";
import { ANCHOS, esperarSinDesbordes } from "./desbordes";

test.describe("/dev/ui · catálogo de componentes", () => {
  test("carga con la marca, el menú correcto y sin desbordes", async ({ page }, info) => {
    await page.goto("/dev/ui");
    await expect(page.getByRole("heading", { level: 1, name: "Componentes" })).toBeVisible();

    if (info.project.name !== "compu") {
      await expect(page.getByRole("link", { name: "Escanear un tubo" })).toBeVisible();
      await expect(page.getByText("Welding Pilar", { exact: true })).toBeVisible();
    } else {
      await expect(page.getByRole("img", { name: "Welding Pilar" })).toBeVisible();
      await expect(page.getByRole("search")).toBeVisible();
    }
    await esperarSinDesbordes(page, info.project.name);
    // WebKit no saca capturas de más de 32767 px de alto: en el iPhone, solo la pantalla.
    await page.screenshot({ path: `test-results/capturas/dev-ui-${info.project.name}.png`, fullPage: info.project.name !== "iphone" });
  });

  for (const ancho of ANCHOS) {
    test(`sin desbordes a ${ancho} px, con letra normal y grande`, async ({ page }, info) => {
      test.skip(info.project.name !== "compu", "los anchos se recorren una sola vez");
      await page.setViewportSize({ width: ancho, height: 900 });
      await page.goto("/dev/ui");
      await esperarSinDesbordes(page, `${ancho} px`);

      await page.evaluate(() => {
        document.documentElement.dataset.letra = "grande";
      });
      await esperarSinDesbordes(page, `${ancho} px con letra grande`);
    });
  }

  test("la letra grande se guarda en el dispositivo", async ({ page }, info) => {
    test.skip(info.project.name !== "celu", "el botón Aa está en el encabezado del celu");
    await page.goto("/dev/ui");
    await page.getByRole("button", { name: "Letra grande" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Letra grande activada" })).toBeVisible();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-letra", "grande");
    await expect(page.getByRole("button", { name: "Letra grande" })).toHaveAttribute("aria-pressed", "true");
  });

  test("el ConfirmDialog exige motivo", async ({ page }) => {
    await page.goto("/dev/ui");
    await page.getByRole("button", { name: "Abrir ConfirmDialog" }).click();
    const dialogo = page.getByRole("alertdialog");
    await dialogo.getByRole("button", { name: "Dar de baja" }).click();
    await expect(dialogo.getByText("Escribí el motivo para seguir.")).toBeVisible();
    await dialogo.getByLabel("Motivo").fill("Pinchado");
    await dialogo.getByRole("button", { name: "Dar de baja" }).click();
    await expect(page.getByText("Dado de baja: Pinchado")).toBeVisible();
  });

  test("el manifest de la PWA tiene la marca", async ({ request }) => {
    const respuesta = await request.get("/manifest.webmanifest");
    expect(respuesta.ok()).toBe(true);
    const manifest = (await respuesta.json()) as { theme_color: string; display: string; icons: unknown[] };
    expect(manifest.theme_color).toBe("#f2ede3");
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
  });

  test("el service worker existe", async ({ request }) => {
    const respuesta = await request.get("/serwist/sw.js");
    expect(respuesta.ok()).toBe(true);
    expect(await respuesta.text()).toContain("/sin-conexion");
  });
});
