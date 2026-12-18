import { anotar, borrarEmpleadoQa, borrarPreciosQa, borrarQaTest, contarQaTest, volverNumeradorRemitos } from "./qa-test";

/** Siempre, aunque un test falle: borra todo lo QA-TEST y el usuario, y deja anotado lo que quedó (tiene que ser 0). */
export default async function teardown(): Promise<void> {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // CI
  }
  if (process.env.QA_TEST_CONSERVAR) {
    anotar("nota", "QA_TEST_CONSERVAR: no se borra (borrar a mano con tests/prod/limpiar.ts)");
    return;
  }
  await borrarQaTest("fin de la corrida");
  await borrarEmpleadoQa();
  await borrarPreciosQa();
  console.log("Numerador de remitos:", await volverNumeradorRemitos());
  const quedan = await contarQaTest();
  anotar("nota", "control final", quedan);
  const sobras = Object.entries(quedan).filter(([, n]) => n > 0);
  if (sobras.length) console.error("QA-TEST: quedaron datos", sobras);
}
