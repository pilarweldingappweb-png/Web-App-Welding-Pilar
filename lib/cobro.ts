import { z } from "zod";

const num = z.coerce.number();

/** Lo que devuelve `cobro_mes` (§8.9). */
export const esquemaCobro = z.object({
  periodo: z.string(),
  total: num,
  total_acarreo: num,
  total_alquiler: num,
  tubos_entregados: num,
  meses_alquiler: num,
  clientes_facturados: num,
  clientes: z.array(
    z.object({
      cliente_id: z.string(),
      nombre: z.string(),
      paga_alquiler: z.boolean(),
      importe_acarreo: num,
      importe_alquiler: num,
      total: num,
      facturado: z.boolean(),
      acarreos: z.array(
        z.object({ movimiento_id: z.string(), codigo: z.string(), gas: z.string(), fecha: z.string(), remito: num.nullable(), precio: num }),
      ),
      alquileres: z.array(
        z.object({
          estadia_id: z.string(),
          codigo: z.string(),
          gas: z.string(),
          desde: z.string(),
          hasta: z.string().nullable(),
          mes_numero: num,
          cumplido: z.string(),
          dias: num,
          precio: num,
          importe: num,
        }),
      ),
    }),
  ),
});
export type Cobro = z.infer<typeof esquemaCobro>;
export type ClienteCobro = Cobro["clientes"][number];

export type Mes = { anio: number; mes: number };

const NOMBRES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** §8.9: por defecto el mes anterior si hoy es día 1 a 5; si no, el actual. `hoy` en "AAAA-MM-DD". */
export function mesPorDefecto(hoy: string): Mes {
  const [a, m, d] = hoy.split("-").map(Number) as [number, number, number];
  return d <= 5 ? sumarMeses({ anio: a, mes: m }, -1) : { anio: a, mes: m };
}

export function sumarMeses(m: Mes, n: number): Mes {
  const total = m.anio * 12 + (m.mes - 1) + n;
  return { anio: Math.floor(total / 12), mes: (total % 12) + 1 };
}

/** "2026-12" → mes, o null si no es válido. */
export function leerMes(texto: string | undefined | null): Mes | null {
  const r = /^(\d{4})-(\d{2})$/.exec(texto ?? "");
  if (!r) return null;
  const anio = Number(r[1]);
  const mes = Number(r[2]);
  return mes >= 1 && mes <= 12 && anio >= 2020 && anio <= 2100 ? { anio, mes } : null;
}

export function textoMes(m: Mes): string {
  return `${m.anio}-${String(m.mes).padStart(2, "0")}`;
}

export function nombreMes(m: Mes): string {
  const n = NOMBRES[m.mes - 1] ?? "";
  return `${n.charAt(0).toUpperCase()}${n.slice(1)} ${m.anio}`;
}

/** "2026-12-01" → "01/12". */
export function diaMes(fecha: string): string {
  return `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`;
}
