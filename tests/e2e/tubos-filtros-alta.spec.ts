import { expect, test, type Page } from "./base";
import { clienteAdmin } from "../rls/ayuda";
import { DUENIO, entrarYCrearClave } from "./ayuda";

/**
 * 18/12: los recuadros de Hoy abren Tubos con su filtro (?filtro=) y la cantidad coincide; "Agregar tubos" da de
 * alta una tanda (datos una vez, varios códigos). Corre solo (la cantidad de tubos no tiene que cambiar mientras tanto).
 */
test.describe.configure({ mode: "serial" });

const admin = clienteAdmin();
const sufijo = String(Date.now()).slice(-6);
const nuevos = [`95${sufijo}1`, `95${sufijo}2`, `95${sufijo}3`];

test.afterAll(async () => {
  const { data } = await admin.from("tubos").select("id").in("numero_grabado", nuevos);
  const ids = (data ?? []).map((t) => t.id);
  if (ids.length) {
    await admin.from("movimientos").delete().in("tubo_id", ids);
    await admin.from("tubos").delete().in("id", ids);
  }
});

const FILTROS = [
  { id: "cliente", chip: "En clientes" },
  { id: "galpon_lleno", chip: "Llenos" },
  { id: "galpon_vacio", chip: "Vacíos" },
  { id: "fuera", chip: "Recarga y prueba" },
  { id: "camion", chip: "En el camión" },
  { id: "ph", chip: "Prueba vencida o por vencer" },
] as const;

const esCompu = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024;

/** Filas de la lista a la vista: la tabla en la compu, los renglones en el celu. */
async function filas(page: Page): Promise<number> {
  if (await page.getByText("No hay tubos con ese filtro").isVisible()) return 0;
  // Next deja montada (oculta) la pantalla anterior, con su propia tabla: solo las filas a la vista.
  if (esCompu(page)) return page.locator("main table tbody tr").filter({ visible: true }).count();
  return page.locator("main a[href]").filter({ visible: true }).evaluateAll((as) => as.filter((a) => /^\/tubos\/[0-9a-f-]{36}$/.test(a.getAttribute("href") ?? "")).length);
}

async function chipActivo(page: Page) {
  const chip = page.getByRole("group", { name: "Filtrar tubos" }).locator('[aria-pressed="true"]');
  await expect(chip).toHaveCount(1);
  return chip;
}

test("cada ?filtro= marca su chip y la lista tiene la cantidad del chip", async ({ page }) => {
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  for (const f of FILTROS) {
    await page.goto(`/tubos?filtro=${f.id}`);
    const chip = await chipActivo(page);
    await expect(chip, f.id).toContainText(f.chip);
    const cantidad = Number(/\d+/.exec(await chip.innerText())?.[0]);
    expect(await filas(page), `${f.id}: filas = número del chip`).toBe(cantidad);
  }
  // Un valor que no existe: "Todos", sin romper.
  await page.goto("/tubos?filtro=cualquiera");
  await expect(await chipActivo(page)).toContainText("Todos");
});

test("los recuadros de Hoy abren Tubos con su filtro y el mismo número, también después de ir y volver", async ({ page }) => {
  // Cinco vueltas Hoy → Tubos → atrás: en Safari no entran en los 30 s de siempre.
  test.setTimeout(120_000);
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  const recuadros = [
    { id: "cliente", chip: "En clientes" },
    { id: "galpon_lleno", chip: "Llenos" },
    { id: "galpon_vacio", chip: "Vacíos" },
    { id: "fuera", chip: "Recarga y prueba" },
    { id: "camion", chip: "En el camión" },
  ];
  for (const r of recuadros) {
    await page.goto("/");
    const recuadro = page.locator(`main a[href="/tubos?filtro=${r.id}"]`).filter({ visible: true }).first();
    const numero = Number(/\d+/.exec((await recuadro.innerText()).replace(/\./g, ""))?.[0]);
    await recuadro.click();
    await expect(page).toHaveURL(new RegExp(`/tubos\\?filtro=${r.id}$`));
    await expect(await chipActivo(page), r.id).toContainText(r.chip);
    expect(await filas(page), `${r.id}: recuadro de Hoy = lista`).toBe(numero);
    // Volver con el botón del navegador: la próxima vuelta tiene que abrir otro filtro, no el anterior.
    await page.goBack();
  }
});

test("tocar un chip cambia la dirección sin recargar; recargar y volver respetan el filtro", async ({ page }) => {
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  await page.goto("/tubos");
  await page.evaluate(() => ((window as unknown as { sinRecargar: boolean }).sinRecargar = true));
  await page.getByRole("group", { name: "Filtrar tubos" }).getByRole("button", { name: /^Vacíos/ }).click();
  await expect(page).toHaveURL(/\/tubos\?filtro=galpon_vacio$/);
  expect(await page.evaluate(() => (window as unknown as { sinRecargar?: boolean }).sinRecargar)).toBe(true);
  await page.reload();
  await expect(await chipActivo(page)).toContainText("Vacíos");
  await page.getByRole("group", { name: "Filtrar tubos" }).getByRole("button", { name: /^Todos/ }).click();
  await expect(page).toHaveURL(/\/tubos$/);
  // Un solo botón arriba: "Escanear" ya no está (lo hace el menú o el buscador).
  await expect(page.getByRole("link", { name: "Agregar tubos" })).toHaveAttribute("href", "/tubos/nuevo");
  await expect(page.getByRole("main").getByRole("link", { name: "Escanear", exact: true })).toHaveCount(0);
});

test("el buscador de la lista con lector USB abre qué hacer con el tubo", async ({ page }) => {
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  await page.goto("/tubos");
  await page.getByLabel("Buscar tubo, cliente o gas").click();
  await page.keyboard.type("P1130291WP", { delay: 8 });
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/tubos\/[0-9a-f-]{36}\/accion$/);
});

test("Agregar tubos: datos una vez, varios códigos, repetidos avisados y Guardar N tubos", async ({ page }) => {
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  await page.goto("/tubos");
  await page.getByRole("link", { name: "Agregar tubos" }).click();
  await expect(page.getByRole("heading", { name: "Agregar tubos" })).toBeVisible();
  const guardar = page.getByRole("button", { name: "Guardar 0 tubos" });
  await expect(guardar).toBeDisabled();

  await page.getByRole("button", { name: "CO₂" }).click();
  await expect(page.getByLabel("Capacidad (kg)")).toBeVisible();
  await page.getByRole("button", { name: "Oxígeno" }).click();
  await page.getByLabel("Capacidad (m³)").fill("6");
  await page.getByLabel("Año de fabricación").fill("2019");
  await page.getByLabel("Fecha de la última prueba hidráulica").fill("2024-05-10");
  await expect(page.getByText(/La próxima vence en mayo de 2029/)).toBeVisible();

  const campo = page.getByLabel("O escribí el número grabado o el código");
  const lista = page.getByRole("list", { name: "Tubos agregados" });
  await campo.fill(nuevos[0]!);
  await campo.press("Enter");
  await expect(lista).toContainText(`${nuevos[0]}WP`);
  await expect(campo).toHaveValue("");
  await expect(campo).toBeFocused();
  // Repetido en la tanda.
  await campo.fill(nuevos[0]!);
  await campo.press("Enter");
  await expect(page.getByText(`Ya lo agregaste: ${nuevos[0]}WP.`)).toBeVisible();
  // Ya cargado en el sistema (semilla).
  await campo.fill("1130291");
  await campo.press("Enter");
  await expect(page.getByText(/Ya está cargado: P1130291WP/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver el tubo" })).toHaveAttribute("href", /^\/tubos\/[0-9a-f-]{36}$/);
  // Con letras.
  await campo.fill(`${nuevos[1]}wp`);
  await page.getByRole("button", { name: "Agregar", exact: true }).click();
  await expect(lista).toContainText(`${nuevos[1]}WP`);
  // Lector USB sin hacer clic en el campo (compu), o escrito en el campo (celu).
  if (esCompu(page)) {
    await page.getByRole("heading", { name: "Agregar tubos" }).click();
    await page.keyboard.type(nuevos[2]!, { delay: 8 });
    await page.keyboard.press("Enter");
  } else {
    await campo.fill(nuevos[2]!);
    await campo.press("Enter");
  }
  await expect(lista).toContainText(`${nuevos[2]}WP`);

  // Uno distinto al resto: acetileno de 8 kg.
  await page.getByRole("button", { name: `Editar datos de ${nuevos[2]}WP` }).click();
  const hoja = page.getByRole("dialog", { name: `Datos de ${nuevos[2]}WP` });
  await hoja.getByRole("button", { name: "Acetileno" }).click();
  await hoja.getByLabel("Capacidad (kg)").fill("8");
  await hoja.getByRole("button", { name: "Usar estos datos" }).click();
  await expect(lista.getByRole("listitem").filter({ hasText: `${nuevos[2]}WP` })).toContainText("Con datos propios");

  // Quitar uno y volver a ponerlo.
  await page.getByRole("button", { name: `Quitar ${nuevos[1]}WP` }).click();
  await expect(lista.getByRole("listitem")).toHaveCount(2);

  // Salir con tubos sin guardar pregunta.
  await page.getByRole("link", { name: "Tubos", exact: true }).first().click();
  await expect(page.getByRole("alertdialog")).toContainText("¿Salís sin guardar los tubos?");
  await page.getByRole("alertdialog").getByRole("button", { name: /Seguir|Quedarme|Volver/ }).first().click();
  await expect(page).toHaveURL(/\/tubos\/nuevo/);

  await page.getByRole("button", { name: "Guardar 2 tubos" }).dblclick();
  await expect(page.getByText("Listo: 2 tubos dados de alta.")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("link", { name: "Imprimir 2 etiquetas" })).toHaveAttribute("href", /^\/api\/tubos\/etiquetas\?ids=[0-9a-f-]{36},[0-9a-f-]{36}$/);
  const href = await page.getByRole("link", { name: "Imprimir 2 etiquetas" }).getAttribute("href");
  const pdf = await page.request.get(href!);
  expect(pdf.headers()["content-type"]).toContain("application/pdf");

  const { data } = await admin.from("tubos").select("codigo, numero_grabado, capacidad, estado, ph_ultima, tipos_gas(nombre)").in("numero_grabado", nuevos).order("numero_grabado");
  expect(data).toHaveLength(2);
  expect(data![0]).toMatchObject({ codigo: `${nuevos[0]}WP`, capacidad: "6 m³", estado: "galpon_lleno", ph_ultima: "2024-05-10", tipos_gas: { nombre: "Oxígeno" } });
  expect(data![1]).toMatchObject({ codigo: `${nuevos[2]}WP`, capacidad: "8 kg", tipos_gas: { nombre: "Acetileno" } });
});

test("compu: la tabla se ordena por columna y el código es un link a la hoja de vida", async ({ page }) => {
  test.skip(!esCompu(page), "solo compu");
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  await page.goto("/tubos");
  const tabla = page.locator("main table").filter({ visible: true });
  const dias = async () => (await tabla.locator("tbody tr td:nth-child(5)").allInnerTexts()).map(Number);
  await tabla.getByRole("button", { name: "Días" }).click();
  await expect(tabla.locator("th[aria-sort=ascending]")).toHaveCount(1);
  const subiendo = await dias();
  expect(subiendo).toEqual([...subiendo].sort((a, b) => a - b));
  await tabla.getByRole("button", { name: "Días" }).click();
  await expect(tabla.locator("th[aria-sort=descending]")).toHaveCount(1);
  const bajando = await dias();
  expect(bajando).toEqual([...bajando].sort((a, b) => b - a));
  // Clic común: elige la fila (la ficha al costado); el link sirve para abrir en otra pestaña.
  const primero = tabla.locator("tbody tr").first().getByRole("link");
  await expect(primero).toHaveAttribute("href", /^\/tubos\/[0-9a-f-]{36}$/);
  const codigo = await primero.innerText();
  await tabla.locator("tbody tr").nth(1).getByRole("link").click();
  await expect(page).toHaveURL(/\/tubos$/);
  await expect(page.getByRole("complementary", { name: /^Ficha de / })).not.toHaveAccessibleName(`Ficha de ${codigo}`);
});
