/**
 * Conteo de los tubos de Hoy (§9.1): cada tubo dado de alta está en un solo lugar.
 * Clientes + Llenos + Vacíos + Afuera (recarga o prueba) + Camión = total (sin las bajas).
 */
export type TuboParaContar = { estado: string; ph_vence: string | null };

export type ConteoTubos = {
  clientes: number;
  llenos: number;
  /** Llenos con la prueba vencida: siguen siendo llenos, pero no se pueden entregar. */
  llenosVencidos: number;
  /** Llenos que se pueden entregar hoy (prueba al día o sin fecha). */
  llenosDisponibles: number;
  vacios: number;
  afuera: number;
  camion: number;
  total: number;
};

/** Un lleno con la prueba vencida (`ph_vence` antes de hoy, en Argentina) no se puede entregar. */
export function pruebaVencida(t: TuboParaContar, hoy: string): boolean {
  return t.ph_vence !== null && t.ph_vence < hoy;
}

export function contarTubos(
  tubos: readonly TuboParaContar[],
  hoy: string,
): ConteoTubos {
  const vivos = tubos.filter((t) => t.estado !== "baja");
  const de = (...estados: string[]) =>
    vivos.filter((t) => estados.includes(t.estado)).length;
  const llenosVencidos = vivos.filter(
    (t) => t.estado === "galpon_lleno" && pruebaVencida(t, hoy),
  ).length;
  const llenos = de("galpon_lleno");
  return {
    clientes: de("cliente"),
    llenos,
    llenosVencidos,
    llenosDisponibles: llenos - llenosVencidos,
    vacios: de("galpon_vacio"),
    afuera: de("recarga", "prueba"),
    camion: de("camion"),
    total: vivos.length,
  };
}
