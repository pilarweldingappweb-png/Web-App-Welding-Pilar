/**
 * Limpieza a mano de los QA-TEST (si una corrida se cortó):
 *   npx tsx tests/prod/limpiar.mts
 */
import { borrarEmpleadoQa, borrarPreciosQa, borrarQaTest, contarQaTest, volverNumeradorRemitos } from "./qa-test";

process.loadEnvFile(".env.local");
console.log("borrado", await borrarQaTest("limpieza a mano"));
console.log("usuarios borrados", await borrarEmpleadoQa());
console.log("precios borrados", await borrarPreciosQa());
console.log("numerador", await volverNumeradorRemitos());
console.log("quedan", await contarQaTest());
