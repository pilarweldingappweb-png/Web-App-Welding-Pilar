import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { generarExcelCobro } from "@/lib/cobro-excel";
import type { Cobro } from "@/lib/cobro";

const cobro: Cobro = {
  periodo: "2026-12",
  total: 74480,
  total_acarreo: 6440,
  total_alquiler: 68040,
  tubos_entregados: 1,
  meses_alquiler: 3,
  clientes_facturados: 0,
  clientes: [
    {
      cliente_id: "c1",
      nombre: "Taller Ruta 3",
      paga_alquiler: true,
      importe_acarreo: 6440,
      importe_alquiler: 68040,
      total: 74480,
      facturado: false,
      acarreos: [{ movimiento_id: "m1", codigo: "P1WP", gas: "Oxígeno", fecha: "2026-12-05", remito: 318, precio: 6440 }],
      alquileres: [1, 2, 3].map((k) => ({
        estadia_id: `e${k}`,
        codigo: `P${k}WP`,
        gas: "Oxígeno",
        desde: "2026-11-01",
        hasta: null,
        mes_numero: 1,
        cumplido: "2026-12-01",
        dias: 30,
        precio: 22680,
        importe: 22680,
      })),
    },
  ],
};

describe("Excel del cobro (5.11)", () => {
  it("tiene las 3 hojas, encabezados en negrita, formato de pesos y los mismos montos", async () => {
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load((await generarExcelCobro(cobro)).buffer as ArrayBuffer);
    expect(libro.worksheets.map((h) => h.name)).toEqual(["Resumen", "Acarreos", "Alquiler"]);
    const resumen = libro.getWorksheet("Resumen")!;
    expect(resumen.getRow(1).font?.bold).toBe(true);
    expect(resumen.getCell("F2").value).toBe(74480);
    expect(resumen.getColumn("F").numFmt).toContain("$");
    expect(resumen.getCell("A3").value).toBe("Total");
    expect(libro.getWorksheet("Alquiler")!.rowCount).toBe(4);
    expect(libro.getWorksheet("Acarreos")!.getCell("C2").value).toBe(318);
  });
});
