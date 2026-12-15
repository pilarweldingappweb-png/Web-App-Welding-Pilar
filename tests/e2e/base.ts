import { test as base, type Page } from "@playwright/test";

export * from "@playwright/test";

/**
 * iPhone (WebKit, 15/12): la página se ve medio segundo a un segundo antes de responder a los toques,
 * más que en Chrome. Una prueba que toca apenas se ve pierde ese toque (una persona tarda más). En WebKit,
 * después de abrir, recargar o ir atrás o adelante se espera a que deje de cargar, como haría una persona.
 */
async function esperarLista(page: Page) {
  await page.waitForLoadState("networkidle", { timeout: 8_000 }).catch(() => undefined);
}

export const test = base.extend({
  page: async ({ page, browserName }, usar) => {
    if (browserName === "webkit") {
      const goto = page.goto.bind(page);
      const reload = page.reload.bind(page);
      const goBack = page.goBack.bind(page);
      const goForward = page.goForward.bind(page);
      page.goBack = async (...args: Parameters<Page["goBack"]>) => {
        const r = await goBack(...args);
        await esperarLista(page);
        return r;
      };
      page.goForward = async (...args: Parameters<Page["goForward"]>) => {
        const r = await goForward(...args);
        await esperarLista(page);
        return r;
      };
      page.goto = async (...args: Parameters<Page["goto"]>) => {
        const r = await goto(...args);
        await esperarLista(page);
        return r;
      };
      page.reload = async (...args: Parameters<Page["reload"]>) => {
        const r = await reload(...args);
        await esperarLista(page);
        return r;
      };
    }
    await usar(page);
  },
});
