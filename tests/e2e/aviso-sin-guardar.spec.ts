import { expect, test } from "./base";
import { clienteAdmin } from "../rls/ayuda";
import { DUENIO, entrarYCrearClave } from "./ayuda";
import { GLO } from "./rutas";

/**
 * "¿Salís sin guardar?" (auditoría 14/12): con datos cargados avisa al tocar un link o Volver; "Seguir
 * cargando" no pierde nada; después de guardar, Volver no trae de nuevo el formulario. Lo de prueba lleva
 * MARCA y se borra al final.
 */

const admin = clienteAdmin();
const MARCA = `Sin Guardar ${String(Date.now()).slice(-6)}`;

test.skip(({ isMobile }) => !isMobile, "Se prueba en el celu");
test.setTimeout(120_000);

test.afterAll(async () => {
  const { data } = await admin.from("clientes").select("id").ilike("nombre", `%${MARCA}%`);
  const ids = (data ?? []).map((c) => c.id);
  if (ids.length) {
    await admin.from("clientes_alquiler_hist").delete().in("cliente_id", ids);
    await admin.from("clientes").delete().in("id", ids);
  }
  const { count } = await admin.from("clientes").select("id", { count: "exact", head: true }).ilike("nombre", `%${MARCA}%`);
  expect(count).toBe(0);
});

test("Cliente nuevo: avisa al irse con un link o con Volver, y después de guardar no vuelve al formulario", async ({ page }) => {
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  await page.goto("/clientes");
  await page.goto("/clientes/nuevo");

  // Sin cambios, sale sin preguntar.
  await page.goBack();
  await expect(page).toHaveURL(/\/clientes$/);
  await page.goForward();
  await expect(page.getByLabel("Nombre")).toBeVisible();

  await page.getByLabel("Nombre").fill(`Cliente ${MARCA}`);
  const aviso = page.getByRole("alertdialog", { name: "¿Salís sin guardar?" });

  // Un link de la app.
  await page.getByRole("link", { name: /Volver|Clientes/ }).first().click();
  await expect(aviso).toBeVisible();
  await aviso.getByRole("button", { name: "Seguir cargando" }).click();
  await expect(aviso).toBeHidden();
  await expect(page).toHaveURL(/\/clientes\/nuevo/);
  await expect(page.getByLabel("Nombre")).toHaveValue(`Cliente ${MARCA}`);

  // Volver del celu o del navegador.
  await page.goBack();
  await expect(aviso).toBeVisible();
  await aviso.getByRole("button", { name: "Seguir cargando" }).click();
  await expect(page).toHaveURL(/\/clientes\/nuevo/);
  await expect(page.getByLabel("Nombre")).toHaveValue(`Cliente ${MARCA}`);

  // Guardar: va a la ficha, y Volver no trae el formulario de nuevo.
  await page.getByRole("button", { name: /Guardar/ }).click();
  await expect(page.getByRole("heading", { name: `Cliente ${MARCA}` })).toBeVisible({ timeout: 20_000 });
  await page.goBack();
  await expect(page).toHaveURL(/\/clientes$/);
});

test("Cargar pago: Salir sin guardar sale de verdad", async ({ page }) => {
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  await page.goto(`/clientes/${GLO}`);
  await page.goto(`/clientes/${GLO}/pago`);
  await page.getByLabel("Importe").fill("1000");
  await page.goBack();
  // El título dice qué se pierde: "¿Salís sin guardar el pago?" (UX 2.5).
  const aviso = page.getByRole("alertdialog", { name: /¿Salís sin guardar/ });
  await expect(aviso).toBeVisible();
  await aviso.getByRole("button", { name: "Salir sin guardar" }).click();
  await expect(page).toHaveURL(new RegExp(`/clientes/${GLO}$`));
});
