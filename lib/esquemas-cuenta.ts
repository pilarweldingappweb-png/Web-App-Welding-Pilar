import { z } from "zod";

/** "50.000", "$ 50.000,50" o "50000" → 50000 (o 50000.5). Null si no es un monto. */
export function leerMonto(texto: string): number | null {
  const limpio = texto.replace(/[$\s]/g, "").replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) return null;
  const n = Number(limpio);
  return n > 0 ? n : null;
}

/** Tope de un pago o una factura: más que esto es casi seguro un cero de más (QA 18/12, F-05). */
export const IMPORTE_MAXIMO = 100_000_000;

const monto = z
  .string()
  .trim()
  .min(1, "Poné el importe.")
  .refine((v) => leerMonto(v) !== null, "Poné un importe mayor a cero, por ejemplo 50.000.")
  .refine((v) => (leerMonto(v) ?? 0) <= IMPORTE_MAXIMO, "Revisá el importe: es más de cien millones. Fijate que no sobre un cero.");

const fecha = (mensaje: string) => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, mensaje);

/** Cargar factura (§9.12, pruebas 6.1–6.4). */
/** Nota opcional en factura y pago (QA 18/12, F-09). */
const nota = z.string().trim().max(300, "La nota es muy larga: hasta 300 letras.");

export const esquemaFactura = z
  .object({
    numero: z.string().trim().min(1, "Poné el número de la factura.").max(40, "El número es demasiado largo."),
    fecha: fecha("Poné la fecha de la factura."),
    vencimiento: z.string().refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Revisá la fecha."),
    importe: monto,
    periodo: z.string().refine((v) => v === "" || /^\d{4}-(0[1-9]|1[0-2])$/.test(v), "Elegí el mes."),
    notas: nota,
  })
  .refine((d) => d.vencimiento === "" || d.vencimiento >= d.fecha, { message: "El vencimiento no puede ser antes de la fecha.", path: ["vencimiento"] });
export type DatosFactura = z.infer<typeof esquemaFactura>;

export const MEDIOS = [
  { valor: "efectivo", texto: "Efectivo" },
  { valor: "transferencia", texto: "Transferencia" },
  { valor: "cheque", texto: "Cheque" },
  { valor: "otro", texto: "Otro" },
] as const;
export type Medio = (typeof MEDIOS)[number]["valor"];

/** Cargar pago (§9.13, pruebas 6.5–6.9). */
export const esquemaPago = z
  .object({
    importe: monto,
    medio: z.enum(["efectivo", "transferencia", "cheque", "otro"]),
    fecha: fecha("Poné la fecha del pago."),
    chequeCobro: z.string(),
    facturaId: z.string(),
    notas: nota,
  })
  .refine((d) => d.medio !== "cheque" || /^\d{4}-\d{2}-\d{2}$/.test(d.chequeCobro), { message: "Poné la fecha de cobro del cheque.", path: ["chequeCobro"] });
export type DatosPago = z.infer<typeof esquemaPago>;

export const TEXTO_MEDIO: Record<Medio, string> = { efectivo: "Efectivo", transferencia: "Transferencia", cheque: "Cheque", otro: "Otro" };
