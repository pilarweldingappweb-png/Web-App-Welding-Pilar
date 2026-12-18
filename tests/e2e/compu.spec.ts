import { expect, test } from "./base";
import { clienteAdmin } from "../rls/ayuda";
import { DUENIO, entrarYCrearClave } from "./ayuda";

/** Pruebas 9.1–9.4 (compu), Configuración (§9.19) y recuperación de contraseña del dueño. */

const admin = clienteAdmin();
const sufijo = String(Date.now()).slice(-6);
const OXIGENO = "00000000-0000-4000-a000-000000000005";
const tubos: string[] = [];
const clientes: string[] = [];
const codigos: [string, string] = [`P97${sufijo}1WP`, `P97${sufijo}2WP`];

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const { data: cs, error } = await admin
    .from("clientes")
    .insert([{ nombre: `Compu Uno ${sufijo}`, paga_alquiler: false }, { nombre: `Compu Dos ${sufijo}`, paga_alquiler: true }])
    .select("id");
  if (error) throw error;
  clientes.push(...cs.map((c) => c.id));
  const { data: ts, error: e } = await admin
    .from("tubos")
    .insert(codigos.map((codigo, i) => ({ codigo, numero_grabado: `97${sufijo}${i}`, gas_id: OXIGENO, ph_ultima: "2024-03-01" })))
    .select("id");
  if (e) throw e;
  tubos.push(...ts.map((t) => t.id));
});

test.afterAll(async () => {
  await admin.from("movimientos").delete().in("tubo_id", tubos);
  await admin.from("tubos").delete().in("id", tubos);
  await admin.from("clientes_alquiler_hist").delete().in("cliente_id", clientes);
  await admin.from("clientes").delete().in("id", clientes);
  await admin.from("tarifas").delete().eq("vigente_desde", "2099-01-01");
  await admin.from("tipos_gas").delete().eq("nombre", `Helio ${sufijo}`);
  await admin.from("negocio_config").update({ aviso_ph_dias: 60 }).eq("id", 1);
});

test.describe("compu y configuración", () => {
  test.skip(({ isMobile }) => isMobile, "Se prueba en la compu");
  test.setTimeout(120_000);

  test("9.1 y 9.2 · menú de arriba y buscador que abre la ficha (lector USB)", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    const menu = page.getByRole("navigation").filter({ has: page.getByRole("link", { name: "Cobros" }) });
    for (const t of ["Hoy", "Tubos", "Clientes", "Mapa", "Cobros"]) await expect(menu.getByRole("link", { name: t, exact: true })).toBeVisible();
    // El lector escribe el número grabado y manda Enter.
    const buscador = page.locator("#buscar-tubo");
    await buscador.fill(`97${sufijo}1`);
    await buscador.press("Enter");
    await expect(page).toHaveURL(new RegExp(`/tubos/${tubos[1]}$`));
    await expect(page.getByRole("heading", { name: codigos[1] })).toBeVisible();
  });

  test("9.3 · tabla de tubos con filtros y ficha al costado", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/tubos");
    await page.getByLabel("Buscar tubo, cliente o gas").fill(`P97${sufijo}`);
    const tabla = page.getByRole("table");
    await expect(tabla.getByRole("row")).toHaveCount(3);
    await tabla.getByRole("link", { name: codigos[1] }).click();
    await expect(page.getByRole("complementary", { name: `Ficha de ${codigos[1]}` })).toBeVisible();
    await expect(tabla.getByRole("row", { selected: true })).toContainText(codigos[1]);
    await expect(page.getByRole("button", { name: /^Llenos · \d+$/ })).toBeVisible();
  });

  test("9.4 · clientes: lista al costado y detalle sin recargar", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/clientes");
    // Rediseño 18/12: en la compu se abre solo el primer cliente de la lista.
    await page.waitForURL(/\/clientes\/[0-9a-f-]{36}/);
    const lista = page.getByRole("complementary", { name: "Lista de clientes" });
    await lista.getByLabel("Buscar cliente").fill(`compu`);
    await page.evaluate(() => ((window as unknown as { sinRecargar: boolean }).sinRecargar = true));
    await lista.getByRole("link", { name: new RegExp(`Compu Uno ${sufijo}`) }).click();
    await expect(page.getByRole("heading", { name: `Compu Uno ${sufijo}` })).toBeVisible();
    await lista.getByRole("link", { name: new RegExp(`Compu Dos ${sufijo}`) }).click();
    await expect(page.getByRole("heading", { name: `Compu Dos ${sufijo}` })).toBeVisible();
    await expect(page.getByText(/^Paga alquiler · \$/).filter({ visible: true })).toBeVisible();
    await expect(lista.getByRole("link", { name: new RegExp(`Compu Dos ${sufijo}`) })).toHaveAttribute("aria-current", "page");
    expect(await page.evaluate(() => (window as unknown as { sinRecargar?: boolean }).sinRecargar)).toBe(true);
  });

  test("configuración: precio con fecha de vigencia, gas nuevo y avisos", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    // Una pantalla por sección (QA 14/12): desde la lista de Configuración.
    await page.goto("/configuracion");
    await page.getByRole("link", { name: /^Precios/ }).click();
    const precios = page.getByRole("region", { name: "Precios" });
    await precios.getByRole("button", { name: "Acarreo", exact: true }).click();
    await precios.getByLabel("Precio nuevo").fill("7.000");
    await precios.getByLabel("Vale desde").fill("2099-01-01");
    await precios.getByRole("button", { name: "Guardar precio" }).click();
    await expect(page.getByText("Listo: acarreo a $7.000 desde el 01/01/2099")).toBeVisible();
    const { data: t } = await admin.from("tarifas").select("concepto, precio").eq("vigente_desde", "2099-01-01").single();
    expect(t).toEqual({ concepto: "acarreo", precio: 7000 });

    await page.goto("/configuracion/gases");
    const gases = page.getByRole("region", { name: "Tipos de gas" });
    await gases.getByLabel("Gas nuevo").fill(`Helio ${sufijo}`);
    await gases.getByRole("button", { name: "Agregar" }).click();
    await expect(gases.getByRole("listitem").filter({ hasText: `Helio ${sufijo}` })).toBeVisible();

    await page.goto("/configuracion/avisos");
    const avisos = page.getByRole("region", { name: "Avisos" });
    await avisos.getByLabel("Prueba hidráulica: avisar con días de anticipación").fill("abc");
    await avisos.getByRole("button", { name: "Guardar" }).click();
    await expect(avisos.getByText("Poné los días, de 0 a 365.")).toBeVisible();
    await avisos.getByLabel("Prueba hidráulica: avisar con días de anticipación").fill("61");
    await avisos.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText("Listo: avisos guardados")).toBeVisible();
    const { data: cfg } = await admin.from("negocio_config").select("aviso_ph_dias").eq("id", 1).single();
    expect(cfg?.aviso_ph_dias).toBe(61);
  });

  test("me olvidé la contraseña: el empleado no recibe mails", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: "¿Olvidaste tu contraseña?" }).click();
    await page.getByLabel("Tu mail").fill(`cesar@usuarios.weldingpilar.com.ar`);
    await page.getByRole("button", { name: "Mandarme el link" }).click();
    await expect(page.getByText("Los empleados no reciben mails: pedile una contraseña nueva al dueño.")).toBeVisible();
  });
});
