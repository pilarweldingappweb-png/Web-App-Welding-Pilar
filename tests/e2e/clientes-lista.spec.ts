import { expect, test } from "./base";
import { DUENIO, entrarYCrearClave } from "./ayuda";

// Lista de clientes con muchos clientes (decisiones 14/12): CUIT, filtros, los usados arriba, letras y completar datos.
// Solo mira: no guarda nada en los clientes (la base tiene clientes reales).

test("lista de clientes: buscar por CUIT, filtrar, letras y completar datos de a uno", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Se prueba en el celu");
  await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
  await page.goto("/clientes");
  const buscar = page.getByRole("searchbox", { name: "Buscar cliente por nombre, dirección o CUIT" });

  // CUIT con guiones y sin guiones (semilla: Herrería López 30-70987654-3).
  await buscar.fill("30-70987654");
  await expect(page.getByRole("link", { name: /Herrería López/ })).toBeVisible();
  await buscar.fill("3070987654");
  await expect(page.getByRole("link", { name: /Herrería López/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /GLO Industrial/ })).toHaveCount(0);
  await buscar.fill("");

  // Los que se usan arriba (la semilla deja tubos en clientes) y las letras para saltar.
  await expect(page.getByRole("heading", { name: "Con tubos o atendidos hace poco" })).toBeVisible();
  // De a 10 por página, sin scroll infinito (19/12).
  const paginas = page.getByRole("navigation", { name: "Páginas de clientes" });
  await expect(paginas.getByText(/^1 a 10 de \d+ clientes$/)).toBeVisible();
  await paginas.getByRole("button", { name: "Siguientes" }).click();
  await expect(paginas.getByText(/^11 a 20 de \d+ clientes$/)).toBeVisible();
  await page.getByRole("navigation", { name: "Ir a la letra" }).getByRole("button", { name: "Letra H" }).click();
  await expect(page.locator("#letra-H")).toBeFocused();

  // Filtros con contador; el elegido queda en la dirección.
  const filtros = page.getByRole("group", { name: "Filtrar clientes" });
  await filtros.getByRole("button", { name: /^Paga alquiler · \d+$/ }).click();
  await expect(page).toHaveURL(/filtro=alquiler/);
  await expect(page.getByRole("link", { name: /Taller Ruta 3/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Herrería López/ })).toHaveCount(0);

  await filtros.getByRole("button", { name: /^Faltan datos · \d+$/ }).click();
  await expect(page.getByRole("link", { name: /GLO Industrial/ })).toHaveCount(0);
  const completar = page.getByRole("link", { name: "Completar datos de a uno" });
  // Solo si hay clientes sin teléfono o ubicación.
  if (await completar.count()) {
    await completar.click();
    await expect(page.getByRole("heading", { name: "Completar datos" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Guardar y seguir|Guardar cliente/ })).toBeVisible();
    await page.getByRole("link", { name: "Terminar" }).click();
    await expect(page).toHaveURL(/\/clientes\?filtro=faltan$/);
    await expect(page.getByRole("group", { name: "Filtrar clientes" }).getByRole("button", { name: /^Faltan datos/ })).toHaveAttribute("aria-pressed", "true");
  }
});
