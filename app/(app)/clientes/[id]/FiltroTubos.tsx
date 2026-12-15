"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { DaysBar } from "@/components/ui/DaysBar";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";

type Tubo = { id: string; codigo: string; detalle: string; desde: string; porCumplirse: boolean };

const dia = (f: string) => new Date(`${f}T12:00:00-03:00`);

/** Tubos de un cliente que paga alquiler: barra de días por tubo y filtro "Se cumple esta semana" (§9.11). */
export function FiltroTubos({ tubos, periodo, hoy, clienteId }: { tubos: Tubo[]; periodo: number; hoy: string; clienteId: string }) {
  const [filtro, setFiltro] = useState<"todos" | "semana">("todos");
  const lista = filtro === "semana" ? tubos.filter((t) => t.porCumplirse) : tubos;
  return (
    <div className="flex flex-col gap-3">
      {/* Con pocos tubos el filtro no hace falta (QA 14/12). */}
      {tubos.length >= 4 && (
      <SegmentedTabs
        etiqueta="Filtrar tubos"
        valor={filtro}
        onCambio={setFiltro}
        opciones={[
          { valor: "todos", texto: `Todos · ${tubos.length}` },
          { valor: "semana", texto: `Se cumple esta semana · ${tubos.filter((t) => t.porCumplirse).length}` },
        ]}
      />
      )}
      {lista.length === 0 ? (
        <p className="text-cuerpo text-tinta-media">Ningún tubo cumple mes esta semana.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {lista.map((t) => (
            <li key={t.id} className="rounded-tarjeta border border-borde shadow-tarjeta bg-tarjeta hover:bg-hover">
              {/* Toda la tarjeta abre la ficha del tubo; el chevron lo deja claro. */}
              <Link href={`/tubos/${t.id}?desde=${encodeURIComponent(`/clientes/${clienteId}`)}`} className="flex flex-col gap-2 p-4">
                <span className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 flex-wrap items-baseline gap-x-3">
                    <span className="codigo text-cuerpo-l font-bold">{t.codigo}</span>
                    <span className="text-secundario text-tinta-media">{t.detalle}</span>
                  </span>
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-tinta-suave" />
                </span>
                <DaysBar entrega={dia(t.desde)} hoy={dia(hoy)} periodo={periodo} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
