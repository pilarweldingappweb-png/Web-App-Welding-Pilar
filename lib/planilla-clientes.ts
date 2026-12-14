import { COLUMNAS } from "./importar-clientes";

/** exceljs se carga recién cuando hace falta: pesa y solo lo usa esta pantalla. */
async function exceljs() {
  const m = await import("exceljs");
  return m.default ?? m;
}

/** Texto de una celda de exceljs (puede venir como número, fecha, fórmula, link o texto con formato). */
function textoCelda(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    const o = v as {
      text?: unknown;
      result?: unknown;
      richText?: { text: string }[];
    };
    if (Array.isArray(o.richText)) return o.richText.map((r) => r.text).join("");
    if (o.text !== undefined) return textoCelda(o.text);
    if (o.result !== undefined) return textoCelda(o.result);
  }
  return "";
}

/** Primera hoja de un .xlsx como tabla de textos. */
export async function leerXlsx(datos: ArrayBuffer): Promise<string[][]> {
  const ExcelJS = await exceljs();
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(datos);
  const hoja = libro.worksheets[0];
  if (!hoja) return [];
  const tabla: string[][] = [];
  hoja.eachRow({ includeEmpty: true }, (fila, n) => {
    const celdas: string[] = [];
    const valores = Array.isArray(fila.values) ? fila.values.slice(1) : [];
    for (const v of valores) celdas.push(textoCelda(v).trim());
    tabla[n - 1] = celdas;
  });
  return Array.from(tabla, (f) => f ?? []);
}

/** Planilla modelo: encabezados, un renglón que explica cada columna y un ejemplo. */
export async function planillaModelo(): Promise<Blob> {
  const ExcelJS = await exceljs();
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet("Clientes");
  hoja.addRow([...COLUMNAS]);
  hoja.addRow([
    "Obligatorio",
    "Opcional. Con código de área: 11 5303-8409",
    "Opcional",
    "Opcional",
    "Opcional. 11 números: 30-71234567-8",
    "Opcional. Responsable Inscripto, Monotributo, Exento o Consumidor Final",
    "Opcional",
    "Opcional. Con quién hablás",
    "Opcional. Sí o No (si no ponés nada: No)",
    "Opcional. Si paga distinto que el resto, por mes",
    "Opcional. Copiá el link desde Google Maps › Compartir",
    "Opcional",
  ]);
  hoja.addRow([
    "Herrería López",
    "11 5303-8409",
    "Ruta 8 km 50",
    "Pilar",
    "20-12345678-6",
    "Monotributo",
    "herreria@ejemplo.com",
    "Jorge",
    "No",
    "",
    "https://www.google.com/maps/@-34.4587,-58.9142,17z",
    "Abre de 8 a 17",
  ]);
  hoja.getRow(1).font = { bold: true };
  hoja.getRow(2).font = { italic: true, color: { argb: "FF5B5A52" } };
  hoja.columns.forEach((c, i) => (c.width = [32, 26, 28, 18, 20, 26, 26, 20, 20, 22, 40, 30][i] ?? 20));
  hoja.views = [{ state: "frozen", ySplit: 1 }];
  const buffer = await libro.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
