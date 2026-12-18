export type FacturaCuenta = {
  id: string;
  numero: string;
  fecha: string;
  vencimiento: string | null;
  importe: number;
  saldo: number;
  estado: "impaga" | "parcial" | "pagada";
  vencida: boolean;
  archivoPath: string | null;
  creadaEn: string;
  /** Nota opcional (QA 18/12, F-09). */
  notas?: string | null;
};

export type PagoCuenta = {
  id: string;
  fecha: string;
  importe: number;
  medio: "efectivo" | "transferencia" | "cheque" | "otro";
  chequeCobro: string | null;
  estado: "confirmado" | "a_confirmar" | "rechazado" | "anulado";
  comprobantePath: string | null;
  motivo: string | null;
  creadoEn: string;
  notas?: string | null;
};

export type MovimientoCuenta =
  | { tipo: "factura"; fecha: string; factura: FacturaCuenta; saldoDespues: number }
  | { tipo: "pago"; fecha: string; pago: PagoCuenta; saldoDespues: number };

/**
 * Cuenta corriente (§9.11, prueba 6.11): facturas y pagos por fecha, con el saldo después de cada uno.
 * Solo los pagos confirmados bajan el saldo. Devuelve el más nuevo primero.
 */
export function armarCuenta(facturas: FacturaCuenta[], pagos: PagoCuenta[]): MovimientoCuenta[] {
  const todos = [
    ...facturas.map((f) => ({ tipo: "factura" as const, fecha: f.fecha, orden: f.creadaEn, factura: f })),
    ...pagos.map((p) => ({ tipo: "pago" as const, fecha: p.fecha, orden: p.creadoEn, pago: p })),
  ].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.orden.localeCompare(b.orden));
  let saldo = 0;
  const lista: MovimientoCuenta[] = todos.map((m) => {
    if (m.tipo === "factura") {
      saldo += m.factura.importe;
      return { tipo: "factura", fecha: m.fecha, factura: m.factura, saldoDespues: saldo };
    }
    if (m.pago.estado === "confirmado") saldo -= m.pago.importe;
    return { tipo: "pago", fecha: m.fecha, pago: m.pago, saldoDespues: saldo };
  });
  return lista.reverse();
}
