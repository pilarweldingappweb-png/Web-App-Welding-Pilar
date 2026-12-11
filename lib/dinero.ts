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
