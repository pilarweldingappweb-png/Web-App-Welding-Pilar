import { mkdirSync } from "node:fs";
import { test } from "@playwright/test";
import { entrarComo, esperarQuieta, leerDatos, nuevoContexto, pasarClave, type Rol, type Tamano } from "./ayuda-qa";
import type { DatosQA } from "./datos-qa";

/**
 * Benchmarking de UX (rama ux-benchmarking): capturas de las pantallas que se tocan, antes y después.
 * `UX_SALIDA=docs/qa/ux-antes pnpm qa:ux` (o ux-despues). Usa los datos de preparar.qa.ts.
 */
const SALIDA = process.env.UX_SALIDA ?? "docs/qa/ux-despues";
const TUBO = "00000000-0000-4000-c000-000000000001";
const TAMANOS_UX: Tamano[] = [
  { nombre: "375x667", ancho: 375, alto: 667, celu: true },
  { nombre: "390x844", ancho: 390, alto: 844, celu: true },
  { nombre: "1280x800", ancho: 1280, alto: 800, celu: false },
];

type Pantalla = { nombre: string; ruta: (d: DatosQA) => string; roles: Rol[] };
const PANTALLAS: Pantalla[] = [
  { nombre: "inicio", ruta: () => "/", roles: ["duenio", "empleado"] },
  { nombre: "escanear", ruta: () => "/escanear", roles: ["duenio", "empleado"] },
  { nombre: "escanear-visita", ruta: (d) => `/escanear?visita=${d.visita}`, roles: ["duenio", "empleado"] },
  { nombre: "tubo-accion", ruta: () => `/tubos/${TUBO}/accion`, roles: ["duenio", "empleado"] },
  { nombre: "tubo-accion-largo", ruta: (d) => `/tubos/${d.tuboLargo}/accion`, roles: ["duenio", "empleado"] },
  { nombre: "visita", ruta: (d) => `/visita/${d.visita}`, roles: ["duenio", "empleado"] },
  { nombre: "visita-firma", ruta: (d) => `/visita/${d.visita}/firma`, roles: ["duenio", "empleado"] },
  { nombre: "recorrido", ruta: () => "/recorrido", roles: ["duenio"] },
  { nombre: "cliente", ruta: (d) => `/clientes/${d.largo}`, roles: ["duenio", "empleado"] },
  { nombre: "cliente-cuenta", ruta: (d) => `/clientes/${d.largo}?ver=cuenta`, roles: ["duenio"] },
  { nombre: "cliente-nuevo", ruta: () => "/clientes/nuevo", roles: ["duenio"] },
  { nombre: "pago", ruta: (d) => `/clientes/${d.largo}/pago`, roles: ["duenio", "empleado"] },
  { nombre: "cobros-mes", ruta: () => "/cobros", roles: ["duenio"] },
  { nombre: "cobros-deben", ruta: () => "/cobros?ver=deben", roles: ["duenio"] },
  { nombre: "cobros-confirmar", ruta: () => "/cobros?ver=confirmar", roles: ["duenio"] },
  { nombre: "avisos", ruta: () => "/avisos", roles: ["duenio", "empleado"] },
];

for (const rol of ["duenio", "empleado"] as const) {
  for (const t of TAMANOS_UX) {
    test(`ux · ${rol} · ${t.nombre}`, async ({ browser }) => {
      test.setTimeout(600_000);
      mkdirSync(SALIDA, { recursive: true });
      const datos = leerDatos();
      const ctx = await nuevoContexto(browser, t);
      const page = await ctx.newPage();
      await entrarComo(page, rol);
      for (const p of PANTALLAS.filter((x) => x.roles.includes(rol))) {
        await page.goto(p.ruta(datos));
        await pasarClave(page, rol);
        await esperarQuieta(page);
        await page.screenshot({ path: `${SALIDA}/${rol}-${t.nombre}-${p.nombre}.png`, fullPage: true });
      }
      // Menú abierto (celu).
      if (t.celu) {
        await page.goto("/");
        await esperarQuieta(page);
        const menu = page.getByRole("button", { name: "Menú" });
        if (await menu.isVisible().catch(() => false)) {
          await menu.click();
          await page.waitForTimeout(500);
          await page.screenshot({ path: `${SALIDA}/${rol}-${t.nombre}-menu.png` });
        }
      }
      await ctx.close();
    });
  }
}
