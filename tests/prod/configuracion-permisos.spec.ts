import { cliente, db, expect, ir, pagoEnPasos, test } from "./ayuda";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/tipos";
import { contrasenaEmpleado } from "./global-setup";
import { EMPLEADO_QA, PRECIO_QA, anotar } from "./qa-test";
import { formatInTimeZone } from "date-fns-tz";

/** F11 y F12 · Permisos del empleado, configuración (probar y revertir) y usuarios. */
test.describe("empleado", () => {
  test.use({ rol: "empleado" });

  test("las pantallas del dueño lo mandan a Hoy, también por URL directa", async ({ page }) => {
    for (const ruta of ["/configuracion", "/configuracion/usuarios", "/cobros", "/tubos", "/clientes/nuevo", "/clientes/cargar", `/clientes/${cliente(1)}/factura`]) {
      await ir(page, ruta, "empleado");
      await expect.soft(page, ruta).toHaveURL(/\.app\/$|:\d+\/$/);
    }
  });

  test("la base no le deja escribir lo del dueño (RLS), aunque se saltee la pantalla", async () => {
    const emp = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
    const { error } = await emp.auth.signInWithPassword({ email: `${EMPLEADO_QA.usuario}@usuarios.weldingpilar.com.ar`, password: contrasenaEmpleado() });
    expect(error).toBeNull();
    const cfg = await emp.from("negocio_config").update({ umbral_parado_dias: 1 }).eq("id", 1).select("id");
    expect.soft(cfg.data ?? [], "configuración").toEqual([]);
    const tar = await emp.from("tarifas").insert({ concepto: "acarreo", precio: PRECIO_QA, vigente_desde: "2099-01-01" }).select("id");
    expect.soft(tar.error, "precios").not.toBeNull();
    const cli = await emp.from("clientes").delete().eq("id", cliente(4)).select("id");
    expect.soft(cli.data ?? [], "borrar cliente").toEqual([]);
    const fac = await emp.from("facturas").insert({ cliente_id: cliente(4), numero: "9999-99999999", fecha: "2026-12-01", importe: 1 }).select("id");
    expect.soft(fac.error, "facturas").not.toBeNull();
    const usu = await emp.from("profiles").update({ rol: "duenio" }).eq("usuario", EMPLEADO_QA.usuario).select("id");
    expect.soft(usu.data ?? [], "hacerse dueño").toEqual([]);
    await emp.auth.signOut();
  });

  test("F10 · pago del empleado queda a confirmar y el dueño lo confirma", async ({ page, browser }, info) => {
    test.skip(info.project.name !== "mobile", "Una vez alcanza");
    const id = cliente(2);
    await ir(page, `/clientes/${id}`, "empleado");
    await page.getByRole("link", { name: "Cargar un pago" }).click();
    await pagoEnPasos(page, { importe: "30" });
    await page.getByRole("button", { name: "Guardar pago" }).click();
    const igual = page.getByRole("button", { name: "Guardar igual" });
    if (await igual.isVisible().catch(() => false)) await igual.click();
    await expect(page).toHaveURL(new RegExp(`/clientes/${id}`));
    expect((await db.from("pagos").select("estado").eq("cliente_id", id)).data?.map((p) => p.estado)).toEqual(["a_confirmar"]);

    const ctx = await browser.newContext({ storageState: ".qa-prod/auth/duenio.json" });
    const duenio = await ctx.newPage();
    await ir(duenio, "/cobros");
    await duenio.getByRole("link", { name: /Pagos a confirmar/ }).click();
    const fila = duenio.getByRole("list", { name: "Pagos a confirmar" }).getByRole("listitem").filter({ hasText: "QA-TEST Cliente 2" });
    await fila.getByRole("button", { name: "Confirmar" }).click();
    await expect(fila).toHaveCount(0);
    expect((await db.from("pagos").select("estado").eq("cliente_id", id)).data?.map((p) => p.estado)).toEqual(["confirmado"]);
    await ctx.close();
  });
});

test.describe("dueño · configuración (probar y revertir)", () => {
  test.describe.configure({ mode: "serial" });

  test("umbral de parados: 60 → 61, se guarda, y vuelve a 60", async ({ page }, info) => {
    test.skip(info.project.name !== "mobile", "Toca la configuración real: una sola vez y se revierte");
    const antes = (await db.from("negocio_config").select("umbral_parado_dias").eq("id", 1).single()).data!.umbral_parado_dias;
    try {
      await ir(page, "/configuracion/avisos");
      const campo = page.getByLabel("Tubo parado en un cliente: días");
      await expect(campo).toHaveValue(String(antes));
      await campo.fill(String(antes + 1));
      await page.getByRole("button", { name: "Guardar", exact: true }).click();
      await expect(page.getByText("Listo: avisos guardados")).toBeVisible();
      anotar("modificado", "configuración: umbral_parado_dias", { de: antes, a: antes + 1 });
      expect((await db.from("negocio_config").select("umbral_parado_dias").eq("id", 1).single()).data!.umbral_parado_dias).toBe(antes + 1);
      await campo.fill(String(antes));
      await page.getByRole("button", { name: "Guardar", exact: true }).click();
      await expect(page.getByText("Listo: avisos guardados")).toBeVisible();
    } finally {
      await db.from("negocio_config").update({ umbral_parado_dias: antes }).eq("id", 1);
      anotar("modificado", "configuración: umbral_parado_dias vuelto", { a: antes });
    }
    expect((await db.from("negocio_config").select("umbral_parado_dias").eq("id", 1).single()).data!.umbral_parado_dias).toBe(antes);
  });

  test("precio futuro de prueba: se carga, figura como 'Todavía no vale' y se borra", async ({ page }, info) => {
    test.skip(info.project.name !== "mobile", "Una sola vez");
    const desde = formatInTimeZone(new Date(Date.now() + 400 * 86_400_000), "America/Argentina/Buenos_Aires", "yyyy-MM-dd");
    try {
      await ir(page, "/configuracion/precios");
      await page.getByRole("button", { name: /Acarreo/ }).first().click();
      await page.getByLabel("Precio nuevo").fill(String(PRECIO_QA));
      await page.getByLabel("Vale desde").fill(desde);
      await page.getByRole("button", { name: "Guardar precio" }).click();
      await expect(page.getByText(/Listo: acarreo a \$11\.111/)).toBeVisible();
      anotar("creado", "precio de prueba", { precio: PRECIO_QA, desde });
      // El vigente no cambia.
      await expect(page.getByText("$6.440").first()).toBeVisible();
      await page.getByText("Precios anteriores").click();
      await expect(page.getByRole("list", { name: "Historial de precios" })).toContainText("Todavía no vale");
    } finally {
      const { count } = await db.from("tarifas").delete({ count: "exact" }).eq("precio", PRECIO_QA).eq("vigente_desde", desde);
      anotar("borrado", "precio de prueba", count);
    }
  });

  test("usuarios: crear 'QA-TEST Empleado 2' y desactivarlo", async ({ page, browser }, info) => {
    test.skip(info.project.name !== "desktop", "Una sola vez, en la compu");
    const usuario = "qa-test-empleado2";
    await ir(page, "/configuracion/usuarios");
    await page.getByLabel("Nombre").fill("QA-TEST Empleado 2");
    await page.getByLabel("Usuario").fill(usuario);
    await page.getByLabel("Contraseña", { exact: true }).fill(`qa${Date.now()}`);
    await page.getByRole("button", { name: "Crear usuario" }).click();
    await expect(page.getByRole("button", { name: /QA-TEST Empleado 2/ })).toBeVisible();
    anotar("creado", "usuario", usuario);
    await page.getByRole("button", { name: /QA-TEST Empleado 2/ }).click();
    await page.getByRole("button", { name: "Desactivar usuario" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Desactivar" }).click();
    await expect(page.getByText("Desactivado").first()).toBeVisible();
    anotar("modificado", "usuario desactivado", usuario);
    expect((await db.from("profiles").select("activo").eq("usuario", usuario).single()).data?.activo).toBe(false);
    void browser;
  });
});
