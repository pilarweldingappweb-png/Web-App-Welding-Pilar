import { z } from "zod";

/** Lo que devuelve `detalle_visita` (§8.7). */
export const esquemaVisita = z.object({
  id: z.string(),
  abierta: z.boolean(),
  remito_id: z.string().nullable(),
  cliente: z.object({ id: z.string(), nombre: z.string(), direccion: z.string().nullable() }),
  items: z.array(
    z.object({
      tubo_id: z.string(),
      codigo: z.string(),
      gas: z.string(),
      capacidad: z.string().nullable(),
      accion: z.enum(["entrega", "retiro"]),
      ocurrido_en: z.string(),
    }),
  ),
});
export type Visita = z.infer<typeof esquemaVisita>;
