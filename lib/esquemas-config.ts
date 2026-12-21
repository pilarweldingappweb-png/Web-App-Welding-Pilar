import { z } from "zod";
import { leerMonto } from "./esquemas-cuenta";

const entero = (min: number, max: number, mensaje: string) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, mensaje)
    .refine((v) => Number(v) >= min && Number(v) <= max, mensaje);

/** Datos del negocio (§9.19). */
export const esquemaNegocio = z.object({
  nombre: z.string().trim().min(2, "Poné el nombre del negocio.").max(80, "El nombre es demasiado largo."),
  telefono: z.string().trim().max(30, "Revisá el teléfono."),
  // Opcionales: si están, salen en el remito (auditoría 20/12, A-07).
  direccion: z.string().trim().max(120, "La dirección es demasiado larga."),
  cuit: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{2}-?\d{8}-?\d$/.test(v), "Revisá el CUIT. Por ejemplo: 30-71234567-8."),
});
export type DatosNegocio = z.infer<typeof esquemaNegocio>;

/** Alquiler: cada cuántos días se cumple un mes y cuántos meses van sin cargo. */
export const esquemaAlquiler = z.object({
  periodo: entero(1, 365, "Poné los días, de 1 a 365."),
  sinCargo: entero(0, 24, "Poné cuántos meses, de 0 a 24."),
});
export type DatosAlquiler = z.infer<typeof esquemaAlquiler>;

/** Precio nuevo con su fecha de vigencia (prueba 5.10). */
export const esquemaPrecio = z.object({
  concepto: z.enum(["alquiler_mes", "acarreo"]),
  precio: z.string().trim().min(1, "Poné el precio.").refine((v) => leerMonto(v) !== null, "Poné un precio mayor a cero, por ejemplo 22.680."),
  desde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Poné desde cuándo vale."),
});
export type DatosPrecio = z.infer<typeof esquemaPrecio>;

/** Umbrales de avisos (§8.4). */
export const esquemaUmbrales = z.object({
  avisoPh: entero(0, 365, "Poné los días, de 0 a 365."),
  // Antes de entregar o cargar un tubo que vence dentro de estos días, la app pide confirmar (QA 13/12).
  entregaPh: entero(0, 365, "Poné los días, de 0 a 365."),
  parado: entero(1, 365, "Poné los días, de 1 a 365."),
  sinMovimiento: entero(1, 730, "Poné los días, de 1 a 730."),
  // Facturas sin fecha de vencimiento: vencen a estos días de su fecha; 0 = no vencen solas (auditoría 20/12, A-02).
  venceFactura: entero(0, 365, "Poné los días, de 0 a 365."),
  bloquearPh: z.boolean(),
});
export type DatosUmbrales = z.infer<typeof esquemaUmbrales>;

export const esquemaGas = z.object({
  nombre: z.string().trim().min(2, "Poné el nombre del gas.").max(40, "El nombre es demasiado largo."),
});

export const TEXTO_CONCEPTO = { alquiler_mes: "Mes de alquiler", acarreo: "Acarreo" } as const;
