import { writeFileSync } from "node:fs";
import { test } from "@playwright/test";
import {
  CARPETA,
  TAMANOS,
  entrarComo,
  escucharConsola,
  esperarQuieta,
  leerDatos,
  nuevoContexto,
  pasarClave,
  revisar,
  type Hallazgos,
  type Rol,
} from "./ayuda-qa";
import type { DatosQA } from "./datos-qa";

/**
 * Paso 2 de docs/prompt-qa-entrega.md: cada pantalla con datos, por rol y tamaño.
 * Captura en docs/qa/<rol>-<tamaño>-<pantalla>-datos.png y hallazgos en docs/qa/resultados/<rol>-<tamaño>.json.
 */

const SEED = {
  tubo: "00000000-0000-4000-c000-000000000001",
  tuboPhPorVencer: "00000000-0000-4000-c000-000000000008",
  glo: "00000000-0000-4000-b000-000000000001",
};

type Pantalla = { nombre: string; ruta: (d: DatosQA) => string; roles: Rol[] };

const PANTALLAS: Pantalla[] = [
  { nombre: "inicio", ruta: () => "/", roles: ["duenio", "empleado"] },
  { nombre: "escanear", ruta: () => "/escanear", roles: ["duenio", "empleado"] },
  { nombre: "tubos", ruta: () => "/tubos", roles: ["duenio", "empleado"] },
  { nombre: "tubo-ficha", ruta: () => `/tubos/${SEED.tubo}`, roles: ["duenio", "empleado"] },
  { nombre: "tubo-ph-por-vencer", ruta: () => `/tubos/${SEED.tuboPhPorVencer}`, roles: ["duenio"] },
  { nombre: "tubo-en-cliente-largo", ruta: (d) => `/tubos/${d.tuboLargo}`, roles: ["duenio", "empleado"] },
  { nombre: "tubo-accion", ruta: () => `/tubos/${SEED.tubo}/accion`, roles: ["duenio", "empleado"] },
  { nombre: "tubo-nuevo", ruta: () => "/tubos/nuevo", roles: ["duenio"] },
  { nombre: "visita-cliente", ruta: () => `/visita/cliente?tubo=${SEED.tubo}`, roles: ["duenio", "empleado"] },
  { nombre: "clientes", ruta: () => "/clientes", roles: ["duenio", "empleado"] },
  { nombre: "cliente-largo", ruta: (d) => `/clientes/${d.largo}`, roles: ["duenio", "empleado"] },
  { nombre: "cliente-largo-cuenta", ruta: (d) => `/clientes/${d.largo}?ver=cuenta`, roles: ["duenio"] },
  { nombre: "cliente-glo", ruta: () => `/clientes/${SEED.glo}`, roles: ["duenio"] },
  { nombre: "cliente-nuevo", ruta: () => "/clientes/nuevo", roles: ["duenio"] },
  { nombre: "clientes-importar", ruta: () => "/clientes/importar", roles: ["duenio"] },
  { nombre: "factura", ruta: (d) => `/clientes/${d.largo}/factura`, roles: ["duenio"] },
  { nombre: "pago", ruta: (d) => `/clientes/${d.largo}/pago`, roles: ["duenio", "empleado"] },
  { nombre: "cobros-mes", ruta: () => "/cobros", roles: ["duenio"] },
  { nombre: "cobros-deben", ruta: () => "/cobros?ver=deben", roles: ["duenio"] },
  { nombre: "cobros-confirmar", ruta: () => "/cobros?ver=confirmar", roles: ["duenio"] },
  { nombre: "avisos", ruta: () => "/avisos", roles: ["duenio", "empleado"] },
  { nombre: "recorrido", ruta: () => "/recorrido", roles: ["duenio"] },
  { nombre: "mapa", ruta: () => "/mapa", roles: ["duenio"] },
  { nombre: "tandas", ruta: () => "/tandas", roles: ["duenio"] },
  { nombre: "tanda-nueva", ruta: () => "/tandas/nueva", roles: ["duenio"] },
  { nombre: "tanda-vuelta", ruta: (d) => `/tandas/${d.tanda}/escanear?modo=vuelta`, roles: ["duenio"] },
  { nombre: "camion", ruta: () => "/camion", roles: ["duenio", "empleado"] },
  { nombre: "camion-cargar", ruta: () => "/camion/cargar", roles: ["duenio", "empleado"] },
  { nombre: "camion-cerrar", ruta: () => "/camion/cerrar", roles: ["duenio", "empleado"] },
  { nombre: "remito", ruta: (d) => `/remitos/${d.remito}`, roles: ["duenio"] },
  { nombre: "configuracion", ruta: () => "/configuracion", roles: ["duenio"] },
  { nombre: "usuarios", ruta: () => "/configuracion/usuarios", roles: ["duenio"] },
  { nombre: "no-existe", ruta: () => "/esto-no-existe", roles: ["duenio"] },
];

for (const rol of ["duenio", "empleado"] as const) {
  for (const t of TAMANOS) {
    test(`${rol} · ${t.nombre}`, async ({ browser }) => {
      test.setTimeout(900_000);
      const datos = leerDatos();
      const ctx = await nuevoContexto(browser, t);
      const page = await ctx.newPage();
      const consola = escucharConsola(page);
      await entrarComo(page, rol);
      if (t.letraGrande) await page.evaluate(() => localStorage.setItem("wp-letra", "grande"));
      const resultado: Record<string, Hallazgos & { url: string; titulo: string }> = {};
      for (const p of PANTALLAS.filter((x) => x.roles.includes(rol))) {
        consola.length = 0;
        await page.goto(p.ruta(datos));
        await pasarClave(page, rol);
        await esperarQuieta(page);
        await page.screenshot({ path: `${CARPETA.capturas}/${rol}-${t.nombre}-${p.nombre}-datos.png`, fullPage: true });
        const h = await revisar(page, t.nombre === "390" || t.nombre === "1440");
        const titulo = (await page.locator("h1").filter({ visible: true }).first().textContent({ timeout: 2_000 }).catch(() => null)) ?? "(sin título)";
        resultado[p.nombre] = { ...h, consola: [...consola], url: new URL(page.url()).pathname + new URL(page.url()).search, titulo: titulo.trim() };
      }
      writeFileSync(`${CARPETA.resultados}/${rol}-${t.nombre}.json`, JSON.stringify(resultado, null, 2));
      await ctx.close();
    });
  }
}
