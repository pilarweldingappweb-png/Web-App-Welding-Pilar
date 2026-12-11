import { z } from "zod";

const anioActual = new Date().getFullYear();

/** Alta de un tubo (§9, prueba 2.8). */
export const esquemaAltaTubo = z.object({
  codigo: z.string().trim().min(1, "Escribí el código de la etiqueta.").max(40, "El código es demasiado largo."),
  numeroGrabado: z.string().trim().max(20, "El número es demasiado largo.").regex(/^\d*$/, "Solo números."),
  gasId: z.uuid("Elegí el gas."),
  capacidad: z.string().trim().max(20, "Es demasiado largo."),
  material: z.string().trim().max(30, "Es demasiado largo."),
  anio: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d{4}$/.test(v) && Number(v) >= 1950 && Number(v) <= anioActual), "Poné un año de 4 números."),
  phUltima: z
    .string()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Poné la fecha de la última prueba.")
    .refine((v) => v === "" || new Date(v) <= new Date(), "La fecha no puede ser futura."),
  estado: z.enum(["galpon_lleno", "galpon_vacio"]),
});
export type DatosAltaTubo = z.infer<typeof esquemaAltaTubo>;

/** La prueba hidráulica vence 5 años después (§1). */
export function vencePrueba(phUltima: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(phUltima)) return null;
  const [a, m, d] = phUltima.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(a + 5, m - 1, d, 12));
}
