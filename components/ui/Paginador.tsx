"use client";

import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./Button";

/**
 * Listas largas en páginas (Ivana 19/12: "que no haya scroll infinito en ningún lado"). Cada página muestra
 * `porPagina` filas; al cambiar el filtro o la búsqueda (`clave`) vuelve a la primera.
 */
export function usePaginas<T>(items: T[], porPagina: number, clave: string) {
  const [estado, setEstado] = useState({ clave, pagina: 0 });
  const paginas = Math.max(1, Math.ceil(items.length / porPagina));
  const pagina = Math.min(estado.clave === clave ? estado.pagina : 0, paginas - 1);
  const desde = pagina * porPagina;
  return {
    visibles: items.slice(desde, desde + porPagina),
    pagina,
    paginas,
    desde: desde + 1,
    hasta: Math.min(items.length, desde + porPagina),
    total: items.length,
    porPagina,
    irA: (n: number) => setEstado({ clave, pagina: Math.max(0, Math.min(n, paginas - 1)) }),
  };
}

export type Paginas = ReturnType<typeof usePaginas>;

/**
 * Botones "Anteriores" y "Siguientes" debajo de la lista, con "11 a 20 de 107 tubos". Al cambiar de página la
 * pantalla sube al principio de la lista (`ancla`: id del título o de la lista). Con una sola página no se muestra.
 */
export function Paginador({ paginas: p, ancla, nombre, className }: { paginas: Paginas; ancla: string; nombre: string; className?: string }) {
  if (p.paginas <= 1) return null;
  function ir(n: number) {
    p.irA(n);
    requestAnimationFrame(() => document.getElementById(ancla)?.scrollIntoView({ block: "start" }));
  }
  return (
    <nav aria-label={`Páginas de ${nombre}`} className={className ? `flex flex-col gap-2.5 ${className}` : "flex flex-col gap-2.5"}>
      <p aria-live="polite" className="text-center text-cuerpo text-tinta-media tabular-nums">
        {p.desde} a {p.hasta} de {p.total} {nombre}
      </p>
      {/* Uno debajo del otro si no entran: con letra grande a 320 px se pisaban (19/12). */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-3">
        <Button variante="outline" tamanio="M" disabled={p.pagina === 0} icono={<ChevronLeft aria-hidden />} onClick={() => ir(p.pagina - 1)}>
          Anteriores
        </Button>
        <Button
          variante="outline"
          tamanio="M"
          disabled={p.pagina >= p.paginas - 1}
          iconoFinal={<ChevronRight aria-hidden />}
          onClick={() => ir(p.pagina + 1)}
        >
          Siguientes
        </Button>
      </div>
    </nav>
  );
}

/**
 * Para listas armadas en el servidor: recibe las filas ya hechas y muestra `porPagina` por vez, con el Paginador
 * abajo. `id` sirve de ancla para subir al cambiar de página.
 */
export function ListaPaginada({
  children,
  porPagina = 10,
  nombre,
  id,
  className,
  como = "div",
  etiqueta,
}: {
  children: ReactNode[];
  porPagina?: number;
  nombre: string;
  id: string;
  className?: string;
  como?: "div" | "ul";
  etiqueta?: string;
}) {
  const p = usePaginas(children, porPagina, "");
  const Caja = como;
  return (
    <>
      <Caja id={id} aria-label={etiqueta} className={className ? `scroll-mt-28 ${className}` : "scroll-mt-28"}>
        {p.visibles}
      </Caja>
      <Paginador paginas={p} ancla={id} nombre={nombre} className={className?.includes("compu:hidden") ? "compu:hidden" : undefined} />
    </>
  );
}
