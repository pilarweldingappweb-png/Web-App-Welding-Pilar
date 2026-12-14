import { z } from "zod";
import { leerPrecio } from "./dinero";
import { normalizarTelefono } from "./telefono";

/** Cliente nuevo (§6 clientes). El alquiler viene apagado: la mayoría no paga (§1). */
export const esquemaCliente = z.object({
  nombre: z.string().trim().min(1, "Escribí el nombre del cliente.").max(80, "El nombre es demasiado largo."),
  direccion: z.string().trim().max(120, "La dirección es demasiado larga."),
  telefono: z
    .string()
    .trim()
    .refine((v) => v === "" || normalizarTelefono(v) !== null, "Ese número no parece un teléfono. Escribilo con el código de área."),
  contacto: z.string().trim().max(60, "Es demasiado largo."),
  razonSocial: z.string().trim().max(120, "Es demasiado largo."),
  cuit: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{2}-?\d{8}-?\d$/.test(v), "El CUIT tiene 11 números, por ejemplo 30-71234567-8."),
  pagaAlquiler: z.boolean(),
  // Más datos (QA 14/12): todos opcionales.
  email: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) && v.length <= 120), "Ese email no parece válido. Fijate que tenga @ y un punto."),
  localidad: z.string().trim().max(80, "Es demasiado largo."),
  condicionIva: z.string().trim().max(60),
  precioAlquiler: z
    .string()
    .trim()
    .refine((v) => v === "" || leerPrecio(v) !== null, "Escribí el precio en números, por ejemplo 12000."),
  maps: z.string().trim().max(500, "Ese link es demasiado largo."),
  notas: z.string().trim().max(500, "Es demasiado largo."),
});
export type DatosCliente = z.infer<typeof esquemaCliente>;

/** "30712345678" → "30-71234567-8". */
export function formatearCuit(cuit: string): string {
  const d = cuit.replace(/\D/g, "");
  return d.length === 11 ? `${d.slice(0, 2)}-${d.slice(2, 10)}-${d.slice(10)}` : cuit;
}
