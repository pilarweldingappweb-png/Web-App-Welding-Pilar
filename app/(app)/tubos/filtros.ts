/** Filtros de la lista de Tubos (también se abren desde los recuadros del Inicio con `?filtro=`). */

export type Filtro =
  "todos" | "cliente" | "galpon_lleno" | "galpon_vacio" | "fuera" | "camion" | "ph" | "ajenos";

// Los mismos grupos que los recuadros del Inicio. Un lleno con la prueba vencida sigue en "Llenos" (se ve en
// rojo: no se puede entregar); "Recarga y prueba" son solo los que están afuera (QA 14/12).
export const FILTROS: { valor: Filtro; texto: string }[] = [
  { valor: "todos", texto: "Todos" },
  { valor: "cliente", texto: "En clientes" },
  { valor: "galpon_lleno", texto: "Llenos" },
  { valor: "galpon_vacio", texto: "Vacíos" },
  { valor: "fuera", texto: "Recarga y prueba" },
  { valor: "camion", texto: "En el camión" },
  { valor: "ph", texto: "Prueba vencida o por vencer" },
  { valor: "ajenos", texto: "De clientes" },
];

export function esFiltro(v: unknown): v is Filtro {
  return typeof v === "string" && FILTROS.some((f) => f.valor === v);
}
