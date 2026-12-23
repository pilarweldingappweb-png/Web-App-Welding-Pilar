import { cliente, db, EN_CLIENTE_1, expect, ir, numero, siEsAca, test, tubo } from "./ayuda";
import type { Page } from "@playwright/test";

/** Tubos de clientes (23/12): escribir el número desde el Inicio, cargarlo y verlo identificado. */
async function escribir(page: Page, n: string) {
  const hoja = page.getByRole("dialog", { name: "Escribí el número grabado" });
  await expect(hoja).toBeVisible();
  await page.keyboard.type(n);
  await hoja.getByRole("button", { name: "Buscar tubo" }).click();
}

async function desdeInicio(page: Page) {
  await page.getByRole("link", { name: "Escribir el número" }).filter({ visible: true }).click();
}

test.describe("dueño", () => {
  test("escribe el número, lo carga a nombre del cliente y queda identificado", async ({ page, problemas }, info) => {
    const n = info.project.name === "mobile" ? "9990060" : "9990061";
    await ir(page, "/");
    await desdeInicio(page);
    await escribir(page, n);
    await page.getByRole("button", { name: "Es de un cliente: cargarlo" }).click();
    await expect(page.getByLabel("Número grabado (si tiene)")).toHaveValue(n);
    await page.getByLabel("Buscar cliente").fill("QA-TEST Cliente 2");
    await page.getByRole("button", { name: "QA-TEST Cliente 2" }).click();
    await page.getByRole("button", { name: "Oxígeno" }).click();
    await page.getByRole("button", { name: "Lo tiene el cliente" }).click();
    await page.getByRole("button", { name: "Guardar tubo" }).click();
    await expect(page.getByRole("status").getByText(`${n}-C`)).toBeVisible();
    const { data } = await db.from("tubos").select("id, estado, tubos_de_clientes(cliente_id)").eq("codigo", `${n}-C`).single();
    expect(data).toMatchObject({ estado: "cliente", tubos_de_clientes: { cliente_id: cliente(2) } });
    await ir(page, "/tubos?filtro=ajenos");
    await expect(page.getByText("Es de QA-TEST Cliente 2").filter({ visible: true }).first()).toBeVisible();
    await ir(page, `/tubos/${data!.id}`);
    await expect(page.getByText("Es un tubo de un cliente: no paga alquiler.")).toBeVisible();
    await ir(page, `/clientes/${cliente(2)}`);
    await expect(page.getByText("Tubos de clientes · no pagan alquiler")).toBeVisible();
    // Corregir de quién es: pasa a ser nuestro.
    await ir(page, `/tubos/${data!.id}`);
    await page.getByRole("button", { name: "Cambiar de quién es" }).click();
    await page.getByRole("button", { name: "Nuestro", exact: true }).click();
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(page.getByText("Es de QA-TEST Cliente 2")).toHaveCount(0);
    expect(problemas).toEqual([]);
  });
});

test.describe("empleado", () => {
  test.use({ rol: "empleado" });
  test("en plena entrega carga un tubo sin número y se suma solo", async ({ page, context, problemas }, info) => {
    const n = info.project.name === "mobile" ? 5 : 6;
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation(EN_CLIENTE_1);
    await ir(page, "/", "empleado");
    await desdeInicio(page);
    await escribir(page, numero(n));
    await page.getByRole("button", { name: /Lo dejo en un cliente/ }).click();
    await siEsAca(page);
    await page.getByRole("button", { name: /escribir el número grabado/i }).first().click();
    await page.getByRole("button", { name: /No tiene número/ }).click();
    await expect(page.getByRole("group", { name: "¿De qué cliente es?" })).toContainText("QA-TEST Cliente 1");
    await page.getByRole("button", { name: "Oxígeno" }).click();
    await page.getByRole("button", { name: "Guardar tubo" }).click();
    const cargado = page.getByRole("status").getByText(/^C-\d+$/);
    await expect(cargado).toBeVisible();
    const codigo = await cargado.innerText();
    await page.getByRole("link", { name: "Seguir con la entrega" }).click();
    await expect(page.getByText("Sumado: lo retirás")).toBeVisible();
    await expect(page.getByText("· 2 tubos")).toBeVisible();
    const { data } = await db.from("tubos").select("estado").eq("codigo", codigo).single();
    expect(["galpon_vacio", "camion"]).toContain(data?.estado);
    expect((await db.from("tubos").select("estado").eq("id", tubo(n)).single()).data?.estado).toBe("cliente");
    expect(problemas).toEqual([]);
  });
});
