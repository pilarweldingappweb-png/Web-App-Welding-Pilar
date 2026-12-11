import { z } from "zod";

/** Lo que devuelve `estado_camion()` (§9.14). */
export const esquemaCamion = z.object({
  jornada: z.object({ id: z.string(), fecha: z.string() }).nullable(),
  salio_con: z.number(),
  arriba: z.array(
    z.object({
      tubo_id: z.string(),
      codigo: z.string(),
      gas: z.string(),
      capacidad: z.string().nullable(),
      lleno: z.boolean(),
      cliente: z.string().nullable(),
      subio_en: z.string(),
    }),
  ),
  hoy: z.array(
    z.object({
      id: z.string(),
      tipo: z.enum(["carga_camion", "descarga_camion", "entrega", "retiro"]),
      codigo: z.string(),
      gas: z.string(),
      cliente: z.string().nullable(),
      ocurrido_en: z.string(),
    }),
  ),
});
export type EstadoCamion = z.infer<typeof esquemaCamion>;
export type TuboArriba = EstadoCamion["arriba"][number];

export const esquemaCierre = z.object({
  jornada_id: z.string().nullable(),
  faltantes: z.array(z.object({ tubo_id: z.string(), codigo: z.string(), gas: z.string(), lleno: z.boolean() })),
});
export type CierreJornada = z.infer<typeof esquemaCierre>;

export function textoHecho(tipo: EstadoCamion["hoy"][number]["tipo"], cliente: string | null): string {
  switch (tipo) {
    case "carga_camion":
      return "Lo cargaste al camión";
    case "descarga_camion":
      return "Lo bajaste en el galpón";
    case "entrega":
      return cliente ? `Lo dejaste en ${cliente}` : "Lo entregaste";
    case "retiro":
      return cliente ? `Lo retiraste de ${cliente}` : "Lo retiraste";
  }
}
