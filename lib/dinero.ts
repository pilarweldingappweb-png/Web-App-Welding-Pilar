const sinDecimales = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  currencyDisplay: "narrowSymbol",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const conDecimales = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  currencyDisplay: "narrowSymbol",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formatea un monto como `$43.000` (§5.4).
 * Sin decimales, salvo que el monto tenga centavos: `$43.000,50`.
 */
export function formatearDinero(monto: number): string {
  const tieneCentavos = Math.round(monto * 100) % 100 !== 0;
  const texto = (tieneCentavos ? conDecimales : sinDecimales).format(monto);
  // Intl mete un espacio duro entre el signo y el número: "$ 43.000". Lo sacamos.
  return texto.replace(/\$\s/u, "$").replace(/-\$/u, "-$");
}

/** "$ 12.500,50" → 12500.5; "15000" → 15000. Vacío o raro → null. */
export function leerPrecio(texto: string): number | null {
  let t = texto.replace(/[$\s]/g, "");
  if (!t) return null;
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
  else t = t.replace(/[.,](?=\d{3}(\D|$))/g, "");
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) && n < 100_000_000 ? Math.round(n * 100) / 100 : null;
}
