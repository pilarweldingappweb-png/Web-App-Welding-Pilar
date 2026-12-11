import ExcelJS from "exceljs";
import type { Cobro } from "./cobro";

const FORMATO_PESOS = '"$" #,##0';

function fechaExcel(fecha: string): Date {
  // Fecha sola: se guarda a medianoche UTC para que Excel muestre ese día.
  return new Date(`${fecha.slice(0, 10)}T00:00:00Z`);
}

function encabezado(hoja: ExcelJS.Worksheet, columnas: { header: string; key: string; width: number; pesos?: boolean; fecha?: boolean }[]) {
  hoja.columns = columnas.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  hoja.getRow(1).font = { bold: true };
  hoja.views = [{ state: "frozen", ySplit: 1 }];
  for (const c of columnas) {
    if (c.pesos) hoja.getColumn(c.key).numFmt = FORMATO_PESOS;
    if (c.fecha) hoja.getColumn(c.key).numFmt = "dd/mm/yyyy";
  }
}

/** Excel del cobro del mes (§8.9): Resumen, Acarreos y Alquiler. */
export async function generarExcelCobro(cobro: Cobro): Promise<Uint8Array> {
  const libro = new ExcelJS.Workbook();
  libro.creator = "Welding Pilar";

  const resumen = libro.addWorksheet("Resumen");
  encabezado(resumen, [
    { header: "Cliente", key: "cliente", width: 32 },
    { header: "Tubos entregados", key: "entregados", width: 16 },
    { header: "Acarreos", key: "acarreo", width: 14, pesos: true },
    { header: "Meses de alquiler", key: "meses", width: 17 },
    { header: "Alquiler", key: "alquiler", width: 14, pesos: true },
    { header: "Total", key: "total", width: 14, pesos: true },
    { header: "Factura cargada", key: "facturado", width: 15 },
  ]);
  for (const c of cobro.clientes) {
    resumen.addRow({
      cliente: c.nombre,
      entregados: c.acarreos.length,
      acarreo: c.importe_acarreo,
      meses: c.paga_alquiler || c.alquileres.length ? c.alquileres.length : "No paga alquiler",
      alquiler: c.importe_alquiler,
      total: c.total,
      facturado: c.facturado ? "Sí" : "No",
    });
  }
  const filaTotal = resumen.addRow({
    cliente: "Total",
    entregados: cobro.tubos_entregados,
    acarreo: cobro.total_acarreo,
    meses: cobro.meses_alquiler,
    alquiler: cobro.total_alquiler,
    total: cobro.total,
  });
  filaTotal.font = { bold: true };
  resumen.addRow({});
  resumen.addRow({ cliente: "No incluye el gas." });

  const acarreos = libro.addWorksheet("Acarreos");
  encabezado(acarreos, [
    { header: "Cliente", key: "cliente", width: 32 },
    { header: "Fecha", key: "fecha", width: 12, fecha: true },
    { header: "Remito", key: "remito", width: 10 },
    { header: "Tubo", key: "tubo", width: 16 },
    { header: "Gas", key: "gas", width: 14 },
    { header: "Acarreo", key: "precio", width: 12, pesos: true },
  ]);
  for (const c of cobro.clientes) {
    for (const a of c.acarreos) {
      acarreos.addRow({ cliente: c.nombre, fecha: fechaExcel(a.fecha), remito: a.remito ?? "", tubo: a.codigo, gas: a.gas, precio: a.precio });
    }
  }

  const alquiler = libro.addWorksheet("Alquiler");
  encabezado(alquiler, [
    { header: "Cliente", key: "cliente", width: 32 },
    { header: "Tubo", key: "tubo", width: 16 },
    { header: "Gas", key: "gas", width: 14 },
    { header: "Entrega", key: "desde", width: 12, fecha: true },
    { header: "Retiro", key: "hasta", width: 12, fecha: true },
    { header: "Mes N°", key: "mes", width: 8 },
    { header: "Se cumplió", key: "cumplido", width: 12, fecha: true },
    { header: "Días cobrados", key: "dias", width: 13 },
    { header: "Precio", key: "precio", width: 12, pesos: true },
    { header: "Importe", key: "importe", width: 12, pesos: true },
  ]);
  for (const c of cobro.clientes) {
    for (const l of c.alquileres) {
      alquiler.addRow({
        cliente: c.nombre,
        tubo: l.codigo,
        gas: l.gas,
        desde: fechaExcel(l.desde),
        hasta: l.hasta ? fechaExcel(l.hasta) : "Sigue",
        mes: l.mes_numero,
        cumplido: fechaExcel(l.cumplido),
        dias: l.dias,
        precio: l.precio,
        importe: l.importe,
      });
    }
  }

  const buffer = await libro.xlsx.writeBuffer();
  return new Uint8Array(buffer);
}
