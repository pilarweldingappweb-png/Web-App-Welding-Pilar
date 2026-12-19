"use client";

import { useMemo, useState } from "react";
import { Paginador, usePaginas } from "@/components/ui/Paginador";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, MessageCircle } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatearDinero } from "@/lib/dinero";

export type FilaDeudor = {
  id: string;
  nombre: string;
  saldo: number;
  atraso: number;
  /** Fecha (AAAA-MM-DD) de la factura impaga más vieja. */
  desde: string | null;
  factura: string | null;
  whatsapp: string | null;
};

type Columna = "nombre" | "saldo" | "desde" | "atraso";
const COLUMNAS: { id: Columna; texto: string; derecha?: boolean }[] = [
  { id: "nombre", texto: "Cliente" },
  { id: "saldo", texto: "Debe", derecha: true },
  { id: "desde", texto: "Desde" },
  { id: "atraso", texto: "Atraso", derecha: true },
];

const dia = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

/** Compu (§9 compu, QA 18/12 F-02): "Te deben" en tabla ancha, ordenable por cliente, monto, fecha y atraso. */
export function TablaDeudores({ filas }: { filas: FilaDeudor[] }) {
  // Por defecto, como en el celu: el más atrasado arriba.
  const [orden, setOrden] = useState<{ col: Columna; sube: boolean }>({ col: "atraso", sube: false });
  const ordenadas = useMemo(
    () =>
      [...filas].sort((a, b) => {
        const va = a[orden.col];
        const vb = b[orden.col];
        if (va === null || vb === null) return va === vb ? 0 : va === null ? 1 : -1;
        const c = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), "es", { numeric: true });
        return orden.sube ? c : -c;
      }),
    [filas, orden],
  );
  // De a 10 por página (19/12, sin scroll infinito); al reordenar vuelve a la primera.
  const pag = usePaginas(ordenadas, 10, `${String(orden.col)}|${orden.sube}`);
  return (
    <div id="tabla-deudores" className="hidden scroll-mt-28 flex-col gap-4 compu:flex">
    <div className="overflow-x-auto rounded-tarjeta border border-divisor bg-tarjeta">
      <table className="w-full text-left text-cuerpo">
        <caption className="sr-only">Clientes que deben</caption>
        <thead className="text-secundario text-tinta-media">
          <tr>
            {COLUMNAS.map((c) => {
              const activa = orden.col === c.id;
              const Icono = !activa ? ArrowUpDown : orden.sube ? ArrowUp : ArrowDown;
              return (
                <th
                  key={c.id}
                  scope="col"
                  aria-sort={activa ? (orden.sube ? "ascending" : "descending") : undefined}
                  className={cn("px-2 py-1.5 font-bold whitespace-nowrap", c.derecha && "text-right")}
                >
                  <button
                    type="button"
                    // Montos y atraso arrancan de mayor a menor; nombre y fecha, de menor a mayor.
                    onClick={() => setOrden(activa ? { col: c.id, sube: !orden.sube } : { col: c.id, sube: c.id === "nombre" || c.id === "desde" })}
                    className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-boton-s px-2 whitespace-nowrap hover:bg-hover active:bg-hover", activa && "text-tinta")}
                  >
                    {c.texto}
                    <Icono aria-hidden className={cn("size-4", !activa && "opacity-50")} />
                  </button>
                </th>
              );
            })}
            <th scope="col" className="px-4 py-3 font-bold">
              <span className="sr-only">Recordar</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-divisor">
          {pag.visibles.map((f) => (
            <tr key={f.id} className="hover:bg-hover">
              <td className="px-4 py-2">
                <Link href={`/clientes/${f.id}?ver=cuenta`} className="inline-flex min-h-12 items-center font-bold underline-offset-4 hover:underline">
                  {f.nombre}
                </Link>
              </td>
              <td className="cifra px-4 py-2 text-right font-bold whitespace-nowrap text-peligro-texto">{formatearDinero(f.saldo)}</td>
              <td className="px-4 py-2 whitespace-nowrap">
                {f.desde ? (
                  <>
                    <span className="tabular-nums">{dia(f.desde)}</span>
                    {f.factura && <span className="text-tinta-media"> · N° {f.factura}</span>}
                  </>
                ) : (
                  "—"
                )}
              </td>
              <td className={cn("cifra px-4 py-2 text-right whitespace-nowrap", f.atraso > 0 ? "font-bold text-peligro-texto" : "text-tinta-media")}>
                {f.atraso > 0 ? `${f.atraso} ${f.atraso === 1 ? "día" : "días"}` : "sin vencer"}
              </td>
              <td className="px-4 py-2 text-right">
                {f.whatsapp && (
                  <a
                    href={f.whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Recordarle a ${f.nombre} por WhatsApp`}
                    className="inline-flex min-h-12 items-center gap-2 font-bold whitespace-nowrap underline"
                  >
                    <MessageCircle aria-hidden className="size-5" />
                    Recordarle
                  </a>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <Paginador paginas={pag} ancla="tabla-deudores" nombre="clientes" className="w-full max-w-[32rem] self-center" />
    </div>
  );
}
