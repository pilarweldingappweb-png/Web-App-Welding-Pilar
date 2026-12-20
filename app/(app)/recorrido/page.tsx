import { redirect } from "next/navigation";

/** El recorrido es una pestaña de Mapa y recorrido (19/12). Los links viejos siguen andando. */
export default function PaginaRecorrido() {
  redirect("/mapa?ver=recorrido");
}
