/** Filtros de la lista de Tubos (también se abren desde los recuadros del Inicio con `?filtro=`). */

export type Filtro =
  "todos" | "cliente" | "galpon_lleno" | "galpon_vacio" | "fuera" | "camion" | "ph";

// Los mismos grupos que los recuadros del Inicio: un lleno con la prueba vencida no se puede entregar
// y va con "Recarga y prueba".
export const FILTROS: { valor: Filtro; texto: string }[] = [
  { valor: "todos", texto: "Todos" },
  { valor: "cliente", texto: "En clientes" },
  { valor: "galpon_lleno", texto: "Llenos" },
  { valor: "galpon_vacio", texto: "Vacíos" },
  { valor: "fuera", texto: "Recarga y prueba" },
  { valor: "camion", texto: "En el camión" },
  { valor: "ph", texto: "Prueba vencida o por vencer" },
];

export function esFiltro(v: unknown): v is Filtro {
  return typeof v === "string" && FILTROS.some((f) => f.valor === v);
}
