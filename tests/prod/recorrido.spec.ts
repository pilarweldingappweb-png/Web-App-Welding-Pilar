import { cliente, db, expect, ir, test } from "./ayuda";
import { formatInTimeZone } from "date-fns-tz";

/** F8 · Recorrido (dueño): sumar una parada QA-TEST, revisar "Arrancar" (solo href), marcarla hecha y quitarla. */
test.describe.configure({ mode: "serial" });

test("F8 · parada QA-TEST: sumar, link a Maps, hecha y quitar", async ({ page, problemas }, info) => {
  const hoy = formatInTimeZone(new Date(), "America/Argentina/Buenos_Aires", "yyyy-MM-dd");
  const { data: reales } = await db.from("paradas").select("id, cliente_id").eq("fecha", hoy);
  const qa = new Set([1, 2, 3, 4, 5].map(cliente));
  test.skip((reales ?? []).some((p) => !qa.has(p.cliente_id ?? "")), "Hay paradas reales hoy: no se toca el recorrido real");
  const n = info.project.name === "mobile" ? 2 : 1;
  const nombre = `QA-TEST Cliente ${n}`;
  await ir(page, "/recorrido");
  await page.getByRole("button", { name: "Agregar parada" }).click();
  await page.getByLabel("¿Qué cliente?").fill(nombre);
  await page.getByRole("button", { name: new RegExp(nombre) }).first().click();
  await page.getByRole("button", { name: "Retirar vacíos" }).click();
  await page.getByRole("button", { name: "Sumar al recorrido" }).click();
  const paradas = page.getByRole("list", { name: "Paradas que faltan" });
  await expect(paradas.getByRole("listitem").filter({ hasText: nombre })).toBeVisible();
  // Con una sola parada no hay "Arrancar con Google Maps": "Cómo llegar" de la próxima parada (solo el href).
  const href = await page.getByRole("link", { name: /Cómo llegar|Arrancar con Google Maps/ }).first().getAttribute("href");
  expect(href).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\//);
  await page.getByRole("button", { name: new RegExp(`^Opciones de ${nombre}`) }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Marcar como hecha" }).click();
  await page.getByText(/^Hechas \(\d+\)/).click();
  await page.getByRole("button", { name: new RegExp(`^Opciones de ${nombre}`) }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Quitar del recorrido" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Quitar" }).click();
  await expect(page.getByRole("button", { name: new RegExp(`^Opciones de ${nombre}`) })).toHaveCount(0);
  expect(problemas).toEqual([]);
});

test("Mapa: lista de clientes con tubos y tarjeta con Ver ficha", async ({ page, problemas }) => {
  await ir(page, "/mapa?ver=clientes");
  const lista = page.getByRole("list", { name: "Clientes con tubos" });
  await expect(lista.getByText(/QA-TEST Cliente 1/).first()).toBeVisible();
  await lista.getByRole("button", { name: /QA-TEST Cliente 1/ }).first().click();
  const tarjeta = page.getByRole("region", { name: /Cliente elegido: QA-TEST Cliente 1/ });
  await expect(tarjeta.getByRole("link", { name: "Ver ficha" })).toHaveAttribute("href", `/clientes/${cliente(1)}`);
  expect(problemas).toEqual([]);
});

test("Mapa y recorrido: sumar desde la pestaña de clientes y verlo en el recorrido", async ({ page, problemas }, info) => {
  test.skip(info.project.name !== "desktop" && info.project.name !== "mobile", "Guarda datos: celu y compu");
  const hoy = formatInTimeZone(new Date(), "America/Argentina/Buenos_Aires", "yyyy-MM-dd");
  const { data: reales } = await db.from("paradas").select("id, cliente_id").eq("fecha", hoy);
  const qa = new Set([1, 2, 3, 4, 5].map(cliente));
  test.skip((reales ?? []).some((p) => !qa.has(p.cliente_id ?? "")), "Hay paradas reales hoy: no se toca el recorrido real");
  const nombre = info.project.name === "mobile" ? "QA-TEST Cliente 2" : "QA-TEST Cliente 1";
  await ir(page, "/recorrido");
  await expect(page).toHaveURL(/\/mapa\?ver=recorrido/);
  await page.getByRole("tab", { name: /Clientes con tubos/ }).click();
  await expect(page).toHaveURL(/ver=clientes/);
  const lista = page.getByRole("list", { name: "Clientes con tubos" });
  await lista.getByRole("button", { name: new RegExp(nombre) }).first().click();
  const tarjeta = page.getByRole("region", { name: new RegExp(`Cliente elegido: ${nombre}`) });
  await tarjeta.getByRole("button", { name: "Sumar al recorrido" }).click();
  await expect(tarjeta.getByText("En el recorrido de hoy")).toBeVisible();
  await expect(lista.getByText(/Parada \d+ del recorrido de hoy/).first()).toBeVisible();
  // "Agregar parada" desde la pestaña de clientes pasa al recorrido y abre la ventana.
  await page.getByRole("button", { name: "Agregar parada" }).first().click();
  await expect(page.getByLabel("¿Qué cliente?")).toBeVisible();
  await page.keyboard.press("Escape");
  const paradas = page.getByRole("list", { name: "Paradas que faltan" });
  await expect(paradas.getByRole("listitem").filter({ hasText: nombre })).toBeVisible();
  // Se quita para dejar el recorrido como estaba.
  await page.getByRole("button", { name: new RegExp(`^Opciones de ${nombre}`) }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Quitar del recorrido" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Quitar" }).click();
  await expect(page.getByRole("button", { name: new RegExp(`^Opciones de ${nombre}`) })).toHaveCount(0);
  expect(problemas).toEqual([]);
});
