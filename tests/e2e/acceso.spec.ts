import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

/** Pruebas 1.1–1.6, 1.8, 1.9, 1.11, 1.12 y 10.5 del plan. Usuarios de scripts/usuarios-prueba.ts. */

function variable(nombre: string): string {
  const v = process.env[nombre];
  if (!v) throw new Error(`Falta ${nombre} en .env.local`);
  return v;
}

const DUENIO = { usuario: "duenio-prueba", contrasena: () => variable("PRUEBA_CONTRASENA_DUENIO") };
const EMPLEADO = { usuario: "empleado-prueba", contrasena: () => variable("PRUEBA_CONTRASENA_EMPLEADO") };

async function entrar(page: Page, usuario: string, contrasena: string) {
  await page.goto("/login");
  await page.getByLabel("Mail o usuario").fill(usuario);
  await page.getByLabel("Contraseña", { exact: true }).fill(contrasena);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/clave/);
}

async function teclear(page: Page, clave: string) {
  for (const d of clave) await page.getByRole("button", { name: d, exact: true }).click();
}

/** Primer ingreso en este dispositivo: crea la clave y entra. */
async function entrarYCrearClave(page: Page, usuario: string, contrasena: string, clave: string) {
  await entrar(page, usuario, contrasena);
  await expect(page.getByRole("heading", { name: "Creá tu clave." })).toBeVisible();
  await teclear(page, clave);
  await page.getByRole("button", { name: "Seguir" }).click();
  await expect(page.getByRole("heading", { name: "Repetí la clave." })).toBeVisible();
  await teclear(page, clave);
  await page.getByRole("button", { name: "Guardar clave" }).click();
  await expect(page).toHaveURL(/\/$/);
}

test.describe("acceso", () => {
  test("10.5 · sin sesión cualquier dirección manda a la entrada", async ({ page }) => {
    for (const ruta of ["/", "/cobros", "/tubos/abc/accion", "/configuracion/usuarios"]) {
      await page.goto(ruta);
      await expect(page).toHaveURL(/\/login/);
    }
  });

  test("datos incorrectos → mensaje claro", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Mail o usuario").fill(DUENIO.usuario);
    await page.getByLabel("Contraseña", { exact: true }).fill("no-es-esta");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByText(/no coinciden/)).toBeVisible();
  });

  test("1.1 y 1.2 · primer ingreso crea la clave; al volver a abrir pide solo la clave", async ({ page, context }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    // "Cerrar y abrir la app": una pestaña nueva no tiene la marca de apertura.
    const otra = await context.newPage();
    await otra.goto("/");
    await expect(otra).toHaveURL(/\/clave/);
    await expect(otra.getByRole("heading", { name: /^Hola, Rubén\./ })).toBeVisible();
    await expect(otra.getByLabel("Mail o usuario")).toHaveCount(0);
    await teclear(otra, "1958");
    await otra.getByRole("button", { name: "Entrar" }).click();
    await expect(otra).toHaveURL(/\/$/);
  });

  test("1.3 · clave equivocada: avisa y a la quinta pide el mail", async ({ page, context }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    const otra = await context.newPage();
    await otra.goto("/");
    await expect(otra).toHaveURL(/\/clave/);
    for (let i = 1; i <= 4; i++) {
      await teclear(otra, "0000");
      await otra.getByRole("button", { name: "Entrar" }).click();
      await expect(otra.getByText(/Esa no es tu clave/)).toBeVisible();
    }
    await teclear(otra, "0000");
    await otra.getByRole("button", { name: "Entrar" }).click();
    await expect(otra).toHaveURL(/\/login\?motivo=intentos/);
  });

  test("1.4 · me olvidé la clave → mail y contraseña, y clave nueva", async ({ page, context }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    const otra = await context.newPage();
    await otra.goto("/");
    await expect(otra).toHaveURL(/\/clave/);
    await otra.getByRole("button", { name: "Me olvidé la clave" }).click();
    await expect(otra).toHaveURL(/\/login\?motivo=olvido/);
    await entrarYCrearClave(otra, DUENIO.usuario, DUENIO.contrasena(), "4321");
  });

  test("1.5 · más de 10 minutos sin usar → vuelve a pedir la clave", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.evaluate(() => localStorage.setItem("wp-ultima-actividad", String(Date.now() - 11 * 60_000)));
    await page.reload();
    await expect(page).toHaveURL(/\/clave/);
  });

  test("1.6 · cerrar sesión desde el menú", async ({ page }) => {
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.getByRole("button", { name: "Menú" }).filter({ visible: true }).click();
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
  });

  test("empleado por URL directa a una pantalla del dueño → vuelve al inicio", async ({ page }) => {
    await entrarYCrearClave(page, EMPLEADO.usuario, EMPLEADO.contrasena(), "2468");
    for (const ruta of ["/configuracion/usuarios", "/cobros", "/tubos"]) {
      await page.goto(ruta);
      await expect(page).toHaveURL(/\/$/);
    }
  });
});

test.describe("usuarios (dueño)", () => {
  // Un solo navegador crea, cambia y desactiva: van en orden.
  test.describe.configure({ mode: "serial" });
  test.skip(({ isMobile }) => !isMobile, "Se prueba una vez, en el celu");

  const usuario = `cesar${Date.now().toString().slice(-6)}`;
  const admin = () =>
    createClient(variable("NEXT_PUBLIC_SUPABASE_URL"), variable("SUPABASE_SERVICE_ROLE_KEY"), {
      auth: { persistSession: false },
    });

  test.afterAll(async () => {
    const { data } = await admin().from("profiles").select("id").eq("usuario", usuario).maybeSingle();
    if (data?.id) await admin().auth.admin.deleteUser(data.id);
  });

  test("1.8, 1.11, 1.12 y 1.9 · crear al empleado, cambiarle la contraseña y desactivarlo", async ({ browser }) => {
    test.setTimeout(120_000);
    const ctxDuenio = await browser.newContext();
    const duenio = await ctxDuenio.newPage();
    await entrarYCrearClave(duenio, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await duenio.goto("/configuracion/usuarios");
    await duenio.getByLabel("Nombre").fill("César E2E");
    await duenio.getByLabel("Usuario").fill(usuario);
    await duenio.getByLabel("Contraseña", { exact: true }).fill("primera1");
    await duenio.getByRole("button", { name: "Crear usuario" }).click();
    await expect(duenio.getByText("César E2E")).toBeVisible();

    // 1.11: entra escribiendo solo el usuario, sin mail.
    const ctxEmp = await browser.newContext();
    const emp = await ctxEmp.newPage();
    await entrarYCrearClave(emp, usuario, "primera1", "2468");

    // 1.12: contraseña nueva; la vieja deja de andar.
    await duenio.getByRole("button", { name: /César E2E/ }).click();
    await duenio.getByLabel("Contraseña nueva").fill("segunda2");
    await duenio.getByRole("button", { name: "Guardar contraseña" }).click();
    await expect(duenio.getByText(/Contraseña nueva guardada/)).toBeVisible();
    const ctxViejo = await browser.newContext();
    const viejo = await ctxViejo.newPage();
    await viejo.goto("/login");
    await viejo.getByLabel("Mail o usuario").fill(usuario);
    await viejo.getByLabel("Contraseña", { exact: true }).fill("primera1");
    await viejo.getByRole("button", { name: "Entrar" }).click();
    await expect(viejo.getByText(/no coinciden/)).toBeVisible();
    await viejo.getByLabel("Contraseña", { exact: true }).fill("segunda2");
    await viejo.getByRole("button", { name: "Entrar" }).click();
    await expect(viejo).toHaveURL(/\/clave/);

    // 1.9: desactivado, no entra más, ni con la sesión abierta.
    await duenio.getByRole("button", { name: /César E2E/ }).click();
    await duenio.getByRole("button", { name: "Desactivar usuario" }).click();
    await duenio.getByRole("alertdialog").getByRole("button", { name: "Desactivar" }).click();
    await expect(duenio.getByText("Desactivado")).toBeVisible();
    await emp.reload();
    await expect(emp).toHaveURL(/\/login/);
    await ctxViejo.clearCookies();
    await viejo.goto("/login");
    await viejo.getByLabel("Mail o usuario").fill(usuario);
    await viejo.getByLabel("Contraseña", { exact: true }).fill("segunda2");
    await viejo.getByRole("button", { name: "Entrar" }).click();
    await expect(viejo.getByText(/usuario está desactivado/)).toBeVisible();

    await Promise.all([ctxDuenio.close(), ctxEmp.close(), ctxViejo.close()]);
  });
});
