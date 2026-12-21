"use client";

import type { ReactNode } from "react";
import { MapPinOff } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/cn";
import { formatearDinero } from "@/lib/dinero";
import { FILTROS_CLIENTE, cumpleFiltro, textoFaltan, type FilaCliente, type FiltroCliente } from "./lista";

/** Botones de filtro con contador, como en Tubos. En el celu se deslizan de costado; con `envolver`, bajan de renglón. */
export function FiltrosClientes({
  clientes,
  filtro,
  onCambiar,
  envolver = false,
  enUnaFila = false,
}: {
  clientes: FilaCliente[];
  filtro: FiltroCliente;
  onCambiar: (f: FiltroCliente) => void;
  envolver?: boolean;
  /** Compu (rediseño 18/12): todos en una fila que se desliza de costado. */
  enUnaFila?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label="Filtrar clientes"
      className={cn(
        "flex gap-2",
        enUnaFila ? "overflow-x-auto pb-1 [scrollbar-width:thin] [&>*]:shrink-0" : envolver ? "flex-wrap" : "-mx-5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] compu:mx-0 compu:flex-wrap compu:overflow-visible compu:px-0",
      )}
    >
      {FILTROS_CLIENTE.map((f) => {
        const n = clientes.filter((c) => cumpleFiltro(c, f.valor)).length;
        return (
          <button
            key={f.valor}
            type="button"
            aria-pressed={filtro === f.valor}
            onClick={() => onCambiar(f.valor)}
            className={cn(
              "relative inline-flex min-h-12 shrink-0 items-center gap-2 rounded-chip border px-4 text-boton-s font-bold whitespace-nowrap transition-colors duration-100",
              filtro === f.valor ? "border-marca-oscuro bg-marca-oscuro text-blanco" : "border-borde bg-tarjeta text-tinta hover:bg-hover",
            )}
          >
            {f.texto}
            <span className="sr-only"> · </span>
            <span className={cn("min-w-6 rounded-full px-1.5 py-0.5 text-center text-secundario tabular-nums", filtro === f.valor ? "bg-blanco/20" : "bg-divisor text-tinta-media")}>{n}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Carteles de la fila: paga alquiler, lo que debe y los datos que faltan. */
export function CartelesCliente({ c }: { c: FilaCliente }) {
  const faltan = textoFaltan(c);
  const carteles: ReactNode[] = [];
  if (c.pagaAlquiler) carteles.push(<StatusBadge key="a" estado="info">Paga alquiler</StatusBadge>);
  // Estado de la cuenta de un vistazo (auditoría 20/12, D7): debe (y si está vencida) o al día si alguna vez se le facturó.
  if (c.saldo > 0)
    carteles.push(
      <StatusBadge key="d" estado="peligro">
        Debe {formatearDinero(c.saldo)}
        {c.atraso && c.atraso > 0 ? ` · vencida hace ${c.atraso === 1 ? "1 día" : `${c.atraso} días`}` : ""}
      </StatusBadge>,
    );
  else if ((c.facturado ?? 0) > 0) carteles.push(<StatusBadge key="d" estado="ok">Al día</StatusBadge>);
  // Lo que falta va en gris y sin recuadro: hoy son casi todos y 107 carteles amarillos cargaban la lista.
  const nota = faltan && (
    <span className="mt-0.5 flex items-center gap-1.5 text-minimo text-tinta-media">
      <MapPinOff aria-hidden className="size-4 shrink-0" strokeWidth={2.4} />
      {faltan}
    </span>
  );
  if (carteles.length === 0) return nota || null;
  return (
    <>
      <span className="mt-1 flex flex-wrap gap-1.5">{carteles}</span>
      {nota}
    </>
  );
}

/**
 * Con el filtro "Faltan datos": cuántos son y el botón que los va abriendo de a uno para completarlos.
 * Ordenados por nombre, como los recorre "Editar" con `?completar=1`.
 */
export function CompletarDatos({ clientes, compacto = false }: { clientes: FilaCliente[]; compacto?: boolean }) {
  const primero = [...clientes].sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }))[0];
  if (!primero) return null;
  const n = clientes.length;
  return (
    <div className="flex flex-col gap-3 rounded-tarjeta border border-divisor bg-tarjeta p-4">
      <p className="text-cuerpo">
        {n === 1 ? "A 1 cliente le falta" : `A ${n} clientes les falta`} el teléfono o la ubicación. Sin ubicación no aparecen en el mapa ni
        en el recorrido.
      </p>
      <ButtonLink href={`/clientes/${primero.id}/editar?completar=1`} tamanio={compacto ? "S" : "M"} className="self-start">
        Completar datos de a uno
      </ButtonLink>
    </div>
  );
}
