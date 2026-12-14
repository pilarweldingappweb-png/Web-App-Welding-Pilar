import { borrarSemilla, cargarSemilla } from "./semilla";

/**
 * `globalSetup` de Playwright y de los tests de RLS: semilla limpia al empezar (si una corrida anterior se cortó,
 * se borra lo que dejó) y borrada al terminar, para que en la base queden solo los datos reales.
 */
export default async function prepararSemilla(): Promise<() => Promise<void>> {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // En CI las variables llegan por el entorno.
  }
  await borrarSemilla();
  await cargarSemilla();
  return borrarSemilla;
}
