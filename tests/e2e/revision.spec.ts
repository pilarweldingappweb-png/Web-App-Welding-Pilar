import { writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { clienteAdmin } from "../rls/ayuda";
import { DUENIO, EMPLEADO, entrarYCrearClave } from "./ayuda";
import { TEXTOS_ERROR_NEXT, vigilarErrores } from "./errores";
import { GLO, TODAS, TUBO } from "./rutas";

/**
 * Revisión de entrega, tareas 1 y 5: ninguna ruta termina en la pantalla de error de Next ni deja errores
 * en la consola; la red de seguridad está en castellano; el mapa que falla no se lleva puesta la pantalla;
 * cargar varios clientes desde una planilla (pruebas 5.14–5.17).
 */

const admin = clienteAdmin();
const marca = `Planilla ${String(Date.now()).slice(-6)}`;

test.afterAll(async () => {
  const { data } = await admin.from("clientes").select("id").ilike("nombre", `%${marca}%`);
  const ids = (data ?? []).map((c) => c.id);
  if (ids.length) {
    await admin.from("clientes_alquiler_hist").delete().in("cliente_id", ids);
    await admin.from("clientes").delete().in("id", ids);
  }
});

const RUTAS_EMPLEADO = ["/", "/camion", "/clientes", `/clientes/${GLO}`, "/avisos", "/escanear", `/tubos/${TUBO}/accion`, "/clientes?para=pago", `/clientes/${GLO}/pago`];
const INEXISTENTES = ["/clientes/00000000-0000-4000-b000-0000000000ff", "/tubos/no-existe", "/remitos/00000000-0000-4000-b000-0000000000ff", "/visita/xyz/firma", "/ruta-que-no-existe"];

test.describe("cero errores en toda la app (Tarea 1)", () => {
  test.setTimeout(300_000);

  test("dueño: todas las rutas, ids inexistentes, volver atrás y recargar sin errores en consola", async ({ page }) => {
    const errores = vigilarErrores(page);
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    for (const ruta of [...TODAS, "/clientes/importar"]) {
      await page.goto(ruta);
      await expect(page.locator("main").first()).toBeVisible();
      await page.waitForLoadState("networkidle");
      await errores.sinPantallaDeError();
    }
    await page.waitForTimeout(4000);
    for (const ruta of INEXISTENTES) {
      await page.goto(ruta);
      await expect(page.getByRole("heading", { name: "No encontramos esta pantalla." })).toBeVisible();
    }
    // Volver atrás desde varias pantallas y recargar en medio de un flujo.
    for (let i = 0; i < 6; i++) {
      await page.goBack();
      await errores.sinPantallaDeError();
    }
    await page.goto(`/tubos/${TUBO}/accion`);
    await page.reload();
    await expect(page.locator("main").first()).toBeVisible();
    await errores.sinPantallaDeError();
    // Las 404 dejan un error de red en la consola (es la respuesta esperada): no cuentan.
    expect(errores.lista.filter((e) => !/status of 404/.test(e))).toEqual([]);
  });

  test("empleado: sus rutas sin errores en consola", async ({ page }) => {
    const errores = vigilarErrores(page);
    await entrarYCrearClave(page, EMPLEADO.usuario, EMPLEADO.contrasena(), "2468");
    for (const ruta of RUTAS_EMPLEADO) {
      await page.goto(ruta);
      await expect(page.locator("main").first()).toBeVisible();
      await page.waitForLoadState("networkidle");
      await errores.sinPantallaDeError();
    }
    // Los avisos de "precargado y no usado" salen unos segundos después de cargar.
    await page.waitForTimeout(4000);
    errores.verificar();
  });

  test("la pantalla de error está en castellano, con Reintentar e Ir al inicio", async ({ page }, info) => {
    await page.goto("/dev/ui");
    await page.getByRole("button", { name: "Probar la pantalla de error" }).click();
    await expect(page.getByRole("heading", { name: "Algo no anduvo" })).toBeVisible();
    await expect(page.getByText("No se perdió nada de lo que cargaste.")).toBeVisible();
    for (const t of TEXTOS_ERROR_NEXT) await expect(page.getByText(t)).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Ir al inicio" })).toHaveAttribute("href", "/");
    await page.screenshot({ path: `test-results/capturas/error-${info.project.name}.png` });
    await page.getByRole("button", { name: "Reintentar" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Componentes" })).toBeVisible();
  });

  test("si el mapa falla, avisa con Reintentar y la lista de clientes sigue andando", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Se prueba en el celu");
    // Sin ResizeObserver el mapa no puede arrancar: simula un navegador o un momento en que Leaflet falla.
    await page.addInitScript(() => {
      const w = window as unknown as { ResizeObserver?: unknown; __ro?: unknown };
      w.__ro = w.ResizeObserver;
      delete w.ResizeObserver;
    });
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/mapa");
    await expect(page.getByText("No se pudo cargar el mapa")).toBeVisible();
    const lista = page.getByRole("list", { name: "Clientes con tubos" });
    await lista.getByRole("button").first().click();
    await expect(page.getByRole("button", { name: "Cerrar la tarjeta" })).toBeVisible();
    for (const t of TEXTOS_ERROR_NEXT) await expect(page.getByText(t)).toHaveCount(0);
    // Vuelve ResizeObserver y "Reintentar" arma el mapa.
    await page.evaluate(() => {
      const w = window as unknown as { ResizeObserver?: unknown; __ro?: unknown };
      w.ResizeObserver = w.__ro;
    });
    await page.getByRole("button", { name: "Reintentar" }).click();
    await expect(page.locator(".leaflet-container")).toBeVisible();
  });
});

test.describe("cargar varios clientes (Tarea 5, pruebas 5.14–5.17)", () => {
  test.setTimeout(150_000);

  test("planilla modelo, vista previa con nuevo / ya existe / revisar, corregir, desmarcar y cargar", async ({ page, isMobile }, info) => {
    test.skip(!isMobile, "Se prueba en el celu");
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/clientes");
    await page.getByRole("link", { name: "Cargar varios" }).click();
    await expect(page.getByRole("heading", { name: "Cargar varios clientes" })).toBeVisible();

    // 5.14: planilla modelo en .xlsx.
    const [bajada] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Bajar planilla modelo" }).click()]);
    expect(bajada.suggestedFilename()).toBe("clientes-welding-pilar.xlsx");

    // 5.15: CSV con ; en Latin-1, encabezados en otro orden y sin tilde, filas vacías, repetidos y teléfonos raros.
    const csv = [
      "TELEFONO;nombre;Direccion;cuit;¿Paga alquiler?",
      `11 5303-8409;Gomería Ñandú ${marca};Ruta 8 km 50;;Sí`,
      `;GOMERIA NANDU ${marca} S.R.L.;;;`,
      ";;;;",
      `abc;Kiosco ${marca};;;No`,
      `;Taller ${marca};;30-71234567-9;`,
      `;Glo Industrial;;;`,
      `0230 442-1234;Herrería ${marca};;;`,
    ].join("\r\n");
    const ruta = info.outputPath("clientes.csv");
    writeFileSync(ruta, Buffer.from(csv, "latin1"));
    await page.locator('input[type="file"]').setInputFiles(ruta);

    const vista = page.getByRole("list", { name: "Vista previa" });
    await expect(vista.getByRole("listitem")).toHaveCount(6);
    const fila = (texto: string) => vista.getByRole("listitem").filter({ hasText: texto });
    await expect(fila(`Gomería Ñandú ${marca}`)).toContainText("Nuevo");
    await expect(fila(`GOMERIA NANDU ${marca}`)).toContainText("Está repetido en la planilla.");
    await expect(fila("Glo Industrial")).toContainText("Ya está cargado.");
    await expect(fila(`Kiosco ${marca}`)).toContainText("El teléfono no se entiende: se guarda vacío.");
    await expect(fila(`Taller ${marca}`)).toContainText("El CUIT está mal escrito.");
    await page.screenshot({ path: `test-results/capturas/importar-vista-previa-${info.project.name}.png`, fullPage: true });

    // 5.16: corregir el CUIT en la vista previa y desmarcar una fila.
    await fila(`Taller ${marca}`).getByLabel("CUIT").fill("20-12345678-6");
    await expect(fila(`Taller ${marca}`)).toContainText("Nuevo");
    await page.getByRole("checkbox", { name: `Cargar Herrería ${marca}` }).uncheck();

    // 5.17: una sola carga, con el resultado.
    await page.getByRole("button", { name: "Cargar 3 clientes" }).click();
    await expect(page.getByText("Se cargaron 3 clientes. 2 ya existían.")).toBeVisible();
    const { data } = await admin.from("clientes").select("nombre, telefono_e164, paga_alquiler, cuit").ilike("nombre", `%${marca}%`).order("nombre");
    expect(data).toEqual([
      { nombre: `Gomería Ñandú ${marca}`, telefono_e164: "+5491153038409", paga_alquiler: true, cuit: null },
      { nombre: `Kiosco ${marca}`, telefono_e164: null, paga_alquiler: false, cuit: null },
      { nombre: `Taller ${marca}`, telefono_e164: null, paga_alquiler: false, cuit: "20-12345678-6" },
    ]);
  });

  test("5.18 · cliente rápido desde la entrega: solo nombre y teléfono", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Se prueba en el celu");
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto(`/clientes/nuevo?volver=${encodeURIComponent(`/visita/cliente?tubo=${TUBO}&accion=entrega`)}`);
    await expect(page.getByLabel("Nombre")).toBeVisible();
    await expect(page.getByLabel("Teléfono (WhatsApp, si lo tenés)")).toBeVisible();
    await expect(page.getByLabel("Dirección")).toHaveCount(0);
    await expect(page.getByLabel("CUIT")).toHaveCount(0);
    await expect(page.getByText("La dirección y la ubicación se guardan solas con esta entrega.")).toBeVisible();
    // Chrome de escritorio y de prueba no tienen la lista de contactos: el botón no aparece.
    await expect(page.getByRole("button", { name: "Elegir de mis contactos" })).toHaveCount(0);
    await page.getByLabel("Nombre").fill(`Rápido ${marca}`);
    await page.getByRole("button", { name: "Guardar cliente" }).click();
    await expect(page).toHaveURL(/\/visita\/cliente\?.*cliente=/);
    const { data } = await admin.from("clientes").select("nombre, direccion, telefono_e164").eq("nombre", `Rápido ${marca}`).single();
    expect(data).toEqual({ nombre: `Rápido ${marca}`, direccion: null, telefono_e164: null });
  });

  test("con Contact Picker (Chrome en Android), Elegir de mis contactos completa nombre y teléfono", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Se prueba en el celu");
    await page.addInitScript(() => {
      const w = window as unknown as { ContactsManager: unknown };
      w.ContactsManager = function ContactsManager() {};
      Object.defineProperty(navigator, "contacts", {
        value: { select: async () => [{ name: ["Ferretería Contacto"], tel: ["+54 9 11 5303-8409"] }] },
      });
    });
    await entrarYCrearClave(page, DUENIO.usuario, DUENIO.contrasena(), "1958");
    await page.goto("/clientes/nuevo?volver=%2Fclientes");
    await page.getByRole("button", { name: "Elegir de mis contactos" }).click();
    await expect(page.getByLabel("Nombre")).toHaveValue("Ferretería Contacto");
    await expect(page.getByLabel("Teléfono (WhatsApp)")).toHaveValue("+54 9 11 5303-8409");
  });
});
