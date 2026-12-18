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
  await ir(page, "/mapa");
  const lista = page.getByRole("list", { name: "Clientes con tubos" });
  await expect(lista.getByText(/QA-TEST Cliente 1/).first()).toBeVisible();
  await lista.getByRole("button", { name: /QA-TEST Cliente 1/ }).first().click();
  const tarjeta = page.getByRole("region", { name: /Cliente elegido: QA-TEST Cliente 1/ });
  await expect(tarjeta.getByRole("link", { name: "Ver ficha" })).toHaveAttribute("href", `/clientes/${cliente(1)}`);
  expect(problemas).toEqual([]);
});
