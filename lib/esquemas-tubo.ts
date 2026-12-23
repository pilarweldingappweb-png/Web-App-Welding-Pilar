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

/** CO₂ y acetileno se miden en kilos; el resto de los gases, en metros cúbicos. */
export function unidadDeGas(nombreGas: string | undefined): "kg" | "m³" {
  return nombreGas && /co₂|co2|acetileno/i.test(nombreGas) ? "kg" : "m³";
}

const esquemaCapacidad = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{1,4}([.,]\d{1,2})?$/.test(v), "Poné solo el número, por ejemplo 6.");

/** La capacidad se pregunta en cada tubo: el número o "No sé" (Rubén, 23/12). Devuelve qué falta, o undefined. */
export function errorDeCapacidad(valor: string, noSabe: boolean, unidad: "kg" | "m³"): string | undefined {
  if (noSabe) return undefined;
  if (valor.trim() === "") return `Poné cuántos ${unidad} tiene o tocá "No sé".`;
  const r = esquemaCapacidad.safeParse(valor);
  return r.success ? undefined : r.error.issues[0]?.message;
}

/** Como se guarda: "7,5 m³". Vacía si no se sabe. */
export function textoCapacidad(valor: string, unidad: "kg" | "m³"): string | undefined {
  const v = valor.trim();
  return v ? `${v.replace(".", ",")} ${unidad}` : undefined;
}

/** Al revés, para editarla: "7,5 m³" → "7,5". */
export function numeroDeCapacidad(texto: string | null): string {
  return /^\s*(\d+(?:[.,]\d+)?)/.exec(texto ?? "")?.[1] ?? "";
}

/** Datos que comparte una tanda de tubos nuevos (alta de varios a la vez, 18/12). La capacidad va en cada tubo. */
export const esquemaDatosTanda = z.object({
  gasId: z.uuid("Elegí el gas."),
  material: esquemaAltaTubo.shape.material,
  anio: esquemaAltaTubo.shape.anio,
  phUltima: esquemaAltaTubo.shape.phUltima,
  estado: esquemaAltaTubo.shape.estado,
});
export type DatosTanda = z.infer<typeof esquemaDatosTanda>;

/** Tubo de un cliente (23/12): el número puede faltar o tener letras. */
export const esquemaTuboCliente = z.object({
  clienteId: z.uuid("Elegí de qué cliente es."),
  numero: z
    .string()
    .transform((v) => v.replace(/\s+/g, "").toUpperCase())
    .refine((v) => /^[A-Z0-9-]{0,20}$/.test(v), "Usá solo números, letras y guiones (hasta 20)."),
  gasId: z.uuid("Elegí el gas."),
  capacidad: esquemaCapacidad,
  phUltima: esquemaAltaTubo.shape.phUltima,
  estado: z.enum(["cliente", "galpon_lleno", "galpon_vacio"]),
});
export type DatosTuboCliente = z.infer<typeof esquemaTuboCliente>;

/**
 * Lo escaneado o escrito, como se guarda: solo números = número grabado y la etiqueta es número + WP (como las
 * que imprime la cargadora, 15/12); con letras = el código tal cual (y el número, si es número + WP).
 * Devuelve null si tiene caracteres que no van en una etiqueta.
 */
export function codigoParaAlta(texto: string): { codigo: string; numero: string | null } | null {
  const t = texto.replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z0-9-]{3,40}$/.test(t)) return null;
  if (/^\d+$/.test(t)) return t.length > 20 ? null : { codigo: `${t}WP`, numero: t };
  const m = /^P?(\d+)WP$/.exec(t);
  return { codigo: t, numero: m?.[1] ?? null };
}
