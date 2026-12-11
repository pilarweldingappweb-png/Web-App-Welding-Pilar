import { describe, expect, it } from "vitest";
import { armarCuenta, type FacturaCuenta, type PagoCuenta } from "@/lib/cuenta";

const factura = (numero: string, fecha: string, importe: number): FacturaCuenta => ({
  id: numero, numero, fecha, vencimiento: null, importe, saldo: importe, estado: "impaga", vencida: false, archivoPath: null, creadaEn: `${fecha}T10:00:00Z`,
});
const pago = (id: string, fecha: string, importe: number, estado: PagoCuenta["estado"] = "confirmado"): PagoCuenta => ({
  id, fecha, importe, medio: "efectivo", chequeCobro: null, estado, comprobantePath: null, motivo: null, creadoEn: `${fecha}T12:00:00Z`,
});

describe("cuenta corriente (6.11)", () => {
  it("ordena por fecha con el saldo después de cada movimiento; lo no confirmado no baja el saldo", () => {
    const c = armarCuenta(
      [factura("F1", "2026-11-01", 50000), factura("F2", "2026-12-01", 30000)],
      [pago("p1", "2026-12-05", 60000), pago("p2", "2026-12-06", 5000, "a_confirmar"), pago("p3", "2026-12-07", 20000)],
    );
    expect(c.map((m) => [m.tipo === "factura" ? m.factura.numero : m.pago.id, m.saldoDespues])).toEqual([
      ["p3", 0],
      ["p2", 20000],
      ["p1", 20000],
      ["F2", 80000],
      ["F1", 50000],
    ]);
  });
});
