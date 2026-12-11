"use client";

import { useState } from "react";
import Link from "next/link";
import { DaysBar } from "@/components/ui/DaysBar";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";

type Tubo = { id: string; codigo: string; detalle: string; desde: string; porCumplirse: boolean };

const dia = (f: string) => new Date(`${f}T12:00:00-03:00`);

/** Tubos de un cliente que paga alquiler: barra de días por tubo y filtro "Se cumple esta semana" (§9.11). */
export function FiltroTubos({ tubos, periodo, hoy }: { tubos: Tubo[]; periodo: number; hoy: string }) {
  const [filtro, setFiltro] = useState<"todos" | "semana">("todos");
  const lista = filtro === "semana" ? tubos.filter((t) => t.porCumplirse) : tubos;
  return (
    <div className="flex flex-col gap-3">
      <SegmentedTabs
        etiqueta="Filtrar tubos"
        valor={filtro}
        onCambio={setFiltro}
        opciones={[
          { valor: "todos", texto: `Todos · ${tubos.length}` },
          { valor: "semana", texto: `Se cumple esta semana · ${tubos.filter((t) => t.porCumplirse).length}` },
        ]}
      />
      {lista.length === 0 ? (
        <p className="text-cuerpo text-tinta-media">Ningún tubo cumple mes esta semana.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {lista.map((t) => (
            <li key={t.id} className="rounded-tarjeta border-[1.5px] border-borde bg-tarjeta p-4">
              <Link href={`/tubos/${t.id}`} className="flex flex-col gap-2">
                <span className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="codigo text-cuerpo-l font-bold">{t.codigo}</span>
                  <span className="text-secundario text-tinta-media">{t.detalle}</span>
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
