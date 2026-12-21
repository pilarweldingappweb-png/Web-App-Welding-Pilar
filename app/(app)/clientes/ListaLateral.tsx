"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { FileSpreadsheet, Plus } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/SearchInput";
import { cn } from "@/lib/cn";
import { agruparLista, coincide, cumpleFiltro, esFiltroCliente, type FilaCliente, type FiltroCliente } from "./lista";
import { CartelesCliente, CompletarDatos, FiltrosClientes } from "./piezas";
import { nombreParaMostrar } from "@/lib/nombre-cliente";

/** Lista de clientes al costado, en la compu, con el elegido resaltado, filtros y separadores por letra. */
/** El empleado ve la misma lista, sin "Nuevo", "Cargar varios" ni filtros (son del dueño, 21/12). */
export function ListaLateral({ clientes, esDuenio }: { clientes: FilaCliente[]; esDuenio: boolean }) {
  const pathname = usePathname();
  const inicial = useSearchParams().get("filtro");
  const [buscar, setBuscar] = useState("");
  const [filtro, setFiltro] = useState<FiltroCliente>(esFiltroCliente(inicial) ? inicial : "todos");
  const filtrados = clientes.filter((c) => cumpleFiltro(c, filtro) && coincide(c, buscar));
  const grupos = agruparLista(filtrados, filtro);
  const conLetras = filtrados.length >= 15 && grupos.length > 3;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-h1-compu">Clientes</h2>
        {esDuenio && (
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/clientes/nuevo?volver=%2Fclientes" tamanio="S" variante="outline" icono={<Plus aria-hidden />}>
            Nuevo
          </ButtonLink>
          <ButtonLink href="/clientes/importar" tamanio="S" variante="outline" icono={<FileSpreadsheet aria-hidden />}>
            Cargar varios
          </ButtonLink>
        </div>
        )}
      </div>
      <SearchInput
        etiqueta={esDuenio ? "Buscar cliente en la lista (nombre, dirección o CUIT)" : "Buscar cliente en la lista (nombre o dirección)"}
        placeholder={esDuenio ? "Nombre, dirección o CUIT" : "Nombre o dirección"}
        value={buscar}
        onChange={(e) => setBuscar(e.target.value)}
      />
      {esDuenio && <FiltrosClientes clientes={clientes} filtro={filtro} onCambiar={setFiltro} enUnaFila />}
      <p aria-live="polite" className={cn("text-secundario text-tinta-media", !buscar.trim() && filtro === "todos" && "sr-only")}>
        {filtrados.length === 1 ? "1 cliente" : `${filtrados.length} clientes`}
        {(buscar.trim() || filtro !== "todos") && ` de ${clientes.length}`}
      </p>
      {filtro === "faltan" && filtrados.length > 0 && <CompletarDatos clientes={filtrados} compacto />}
      <ul aria-label="Clientes" className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain rounded-tarjeta border border-divisor bg-tarjeta">
        {grupos.map((g) => (
          <li key={g.letra}>
            {conLetras && (
              <p aria-hidden className="sticky top-0 z-10 border-b-[1.5px] border-divisor bg-papel px-4 py-1 text-secundario font-bold text-tinta-media">
                {g.letra}
              </p>
            )}
            <ul className="divide-y divide-divisor border-b border-divisor">
              {g.filas.map((c) => {
                const activo = pathname === `/clientes/${c.id}`;
                return (
                  <li key={c.id}>
                    <Link
                      href={`/clientes/${c.id}`}
                      aria-current={activo ? "page" : undefined}
                      className={cn("flex min-h-14 flex-col justify-center gap-0.5 px-4 py-2.5", activo ? "bg-seleccion shadow-[inset_0.25rem_0_0_var(--color-marca-oscuro)]" : "hover:bg-hover")}
                    >
                      <span className="text-cuerpo font-bold">{nombreParaMostrar(c.nombre)}</span>
                      <span className="text-secundario text-tinta-media">{c.tubos === 1 ? "1 tubo" : `${c.tubos} tubos`}</span>
                      <CartelesCliente c={c} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
        {filtrados.length === 0 && (
          <li className="px-4 py-3 text-cuerpo text-tinta-media">
            {buscar.trim() ? `Ningún cliente con «${buscar}».` : filtro === "faltan" ? "Todos tienen teléfono y ubicación." : "Ningún cliente con ese filtro."}
          </li>
        )}
      </ul>
    </>
  );
}
