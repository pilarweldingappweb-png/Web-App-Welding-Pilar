"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileSpreadsheet, Plus } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/SearchInput";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/cn";
import type { FilaCliente } from "./ListaClientes";

const plano = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Lista de clientes al costado, en la compu, con el elegido resaltado. */
export function ListaLateral({ clientes }: { clientes: FilaCliente[] }) {
  const pathname = usePathname();
  const [buscar, setBuscar] = useState("");
  const t = plano(buscar.trim());
  const filtrados = t ? clientes.filter((c) => plano(c.nombre).includes(t) || plano(c.direccion ?? "").includes(t)) : clientes;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-h1-compu">Clientes</h2>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/clientes/nuevo?volver=%2Fclientes" tamanio="S" variante="outline" icono={<Plus aria-hidden />}>
            Nuevo
          </ButtonLink>
          <ButtonLink href="/clientes/importar" tamanio="S" variante="outline" icono={<FileSpreadsheet aria-hidden />}>
            Cargar varios
          </ButtonLink>
        </div>
      </div>
      <SearchInput etiqueta="Buscar cliente" placeholder="Nombre o dirección" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      <ul className="flex max-h-[calc(100dvh-16rem)] flex-col divide-y divide-divisor overflow-y-auto rounded-tarjeta border-[1.5px] border-borde bg-tarjeta">
        {filtrados.map((c) => {
          const activo = pathname === `/clientes/${c.id}`;
          return (
            <li key={c.id}>
              <Link
                href={`/clientes/${c.id}`}
                aria-current={activo ? "page" : undefined}
                className={cn("flex min-h-14 flex-col justify-center gap-0.5 px-4 py-2.5", activo ? "bg-seleccion" : "hover:bg-hover")}
              >
                <span className="text-cuerpo font-bold">{c.nombre}</span>
                <span className="flex flex-wrap items-center gap-2 text-secundario text-tinta-media">
                  {c.tubos === 1 ? "1 tubo" : `${c.tubos} tubos`}
                  {c.pagaAlquiler && <StatusBadge estado="info">Paga alquiler</StatusBadge>}
                </span>
              </Link>
            </li>
          );
        })}
        {filtrados.length === 0 && <li className="px-4 py-3 text-cuerpo text-tinta-media">Ningún cliente con «{buscar}».</li>}
      </ul>
    </>
  );
}
