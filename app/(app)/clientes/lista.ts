/** Lógica de la lista de clientes (celu y costado de la compu): buscar, filtrar, ordenar y agrupar por letra. */

export type FilaCliente = {
  id: string;
  nombre: string;
  direccion: string | null;
  tubos: number;
  /** null: el empleado no lo ve. */
  pagaAlquiler: boolean | null;
  cuit: string | null;
  razonSocial: string | null;
  /** Lo que debe (facturado menos pagado). 0 para el empleado. */
  saldo: number;
  /** Total facturado alguna vez (para decir "Al día" solo a quien tuvo facturas). 0 o ausente para el empleado. */
  facturado?: number;
  /** Días de atraso de la factura vencida más vieja con saldo. null o ausente si no hay. */
  atraso?: number | null;
  faltaTelefono: boolean;
  faltaUbicacion: boolean;
  /** Último movimiento de tubos con este cliente (ISO). null si no hubo o si no se puede ver. */
  ultimoMovimiento: string | null;
};

export type FiltroCliente = "todos" | "con_tubos" | "alquiler" | "deben" | "faltan";

export const FILTROS_CLIENTE: { valor: FiltroCliente; texto: string }[] = [
  { valor: "todos", texto: "Todos" },
  { valor: "con_tubos", texto: "Con tubos" },
  { valor: "alquiler", texto: "Paga alquiler" },
  { valor: "deben", texto: "Deben plata" },
  { valor: "faltan", texto: "Faltan datos" },
];

export function esFiltroCliente(v: unknown): v is FiltroCliente {
  return typeof v === "string" && FILTROS_CLIENTE.some((f) => f.valor === v);
}

/** Sin tildes y en minúscula, para buscar "herre" o "cerveceria". */
export function plano(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/** Busca por nombre, razón social, dirección o CUIT (con o sin guiones). */
export function coincide(c: FilaCliente, buscar: string): boolean {
  const t = plano(buscar.trim());
  if (!t) return true;
  if ([c.nombre, c.razonSocial, c.direccion].some((x) => x && plano(x).includes(t))) return true;
  const digitos = t.replace(/\D/g, "");
  // Solo si escribió números (y nada más que números, guiones, puntos o espacios): "30-7112" o "307112".
  return digitos.length >= 3 && /^[\d\s.\-/]+$/.test(t) && (c.cuit ?? "").replace(/\D/g, "").includes(digitos);
}

export const faltanDatos = (c: FilaCliente) => c.faltaTelefono || c.faltaUbicacion;

/** Texto del cartel de datos que faltan, o null si está completo. */
export function textoFaltan(c: FilaCliente): string | null {
  if (c.faltaTelefono && c.faltaUbicacion) return "Falta teléfono y ubicación";
  if (c.faltaTelefono) return "Falta teléfono";
  if (c.faltaUbicacion) return "Falta ubicación";
  return null;
}

export function cumpleFiltro(c: FilaCliente, f: FiltroCliente): boolean {
  switch (f) {
    case "todos":
      return true;
    case "con_tubos":
      return c.tubos > 0;
    case "alquiler":
      return c.pagaAlquiler === true;
    case "deben":
      return c.saldo > 0;
    case "faltan":
      return faltanDatos(c);
  }
}

/** Letra del índice: la primera letra sin tilde; números y signos van a "#". */
export function letraDe(nombre: string): string {
  const l = plano(nombre.trim()).charAt(0).toUpperCase();
  return /^[A-Z]$/.test(l) ? l : l === "Ñ" ? "N" : "#";
}

/** Agrupa por letra, en orden alfabético (la "#" al final). Ordena los clientes por nombre dentro de cada letra. */
/**
 * Grupos de la lista. Con el filtro "Deben plata", un solo grupo ordenado por lo que deben, de mayor a menor
 * (auditoría 20/12, D7: de un vistazo, quién debe más). Si no, por letra.
 */
export function agruparLista(filas: FilaCliente[], filtro: FiltroCliente): { letra: string; filas: FilaCliente[] }[] {
  if (filtro === "deben") return [{ letra: "", filas: [...filas].sort((a, b) => b.saldo - a.saldo || a.nombre.localeCompare(b.nombre, "es")) }];
  return agruparPorLetra(filas);
}

export function agruparPorLetra(filas: FilaCliente[]): { letra: string; filas: FilaCliente[] }[] {
  const grupos = new Map<string, FilaCliente[]>();
  const ordenadas = [...filas].sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }));
  for (const c of ordenadas) {
    const l = letraDe(c.nombre);
    grupos.set(l, [...(grupos.get(l) ?? []), c]);
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => (a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b)))
    .map(([letra, filas]) => ({ letra, filas }));
}

/**
 * Los que se usan: con tubos o con algún movimiento en los últimos 30 días.
 * Primero el último atendido; sin movimientos a la vista, el que más tubos tiene.
 */
export function usadosPrimero(filas: FilaCliente[], hoy: Date, dias = 30): FilaCliente[] {
  const desde = hoy.getTime() - dias * 86_400_000;
  const reciente = (c: FilaCliente) => c.ultimoMovimiento !== null && Date.parse(c.ultimoMovimiento) >= desde;
  return filas
    .filter((c) => c.tubos > 0 || reciente(c))
    .sort(
      (a, b) =>
        (b.ultimoMovimiento ?? "").localeCompare(a.ultimoMovimiento ?? "") ||
        b.tubos - a.tubos ||
        a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }),
    );
}
