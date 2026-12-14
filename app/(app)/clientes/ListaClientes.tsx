"use client";

import { useState } from "react";
import { FileSpreadsheet, Plus, Store } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListGroup, ListRow } from "@/components/ui/ListRow";
import { SearchInput } from "@/components/ui/SearchInput";
import { StatusBadge } from "@/components/ui/StatusBadge";

export type FilaCliente = { id: string; nombre: string; direccion: string | null; tubos: number; pagaAlquiler: boolean | null };

/** Sin tildes y en minúscula, para buscar "herre" o "cerveceria". */
function plano(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Lista de clientes con buscador (pruebas 5.1 y 5.2). */
export function ListaClientes({ clientes, esDuenio, paraPago = false }: { clientes: FilaCliente[]; esDuenio: boolean; paraPago?: boolean }) {
  const [buscar, setBuscar] = useState("");
  const t = plano(buscar.trim());
  const filtrados = t ? clientes.filter((c) => plano(c.nombre).includes(t) || plano(c.direccion ?? "").includes(t)) : clientes;
  return (
    <div className="flex flex-col gap-4">
      {paraPago && <p className="text-cuerpo-l font-bold">¿De qué cliente es el pago?</p>}
      {esDuenio && !paraPago && (
        <div className="flex flex-wrap gap-2.5">
          <ButtonLink href="/clientes/nuevo?volver=%2Fclientes" tamanio="M" className="grow" icono={<Plus aria-hidden />}>
            Cliente nuevo
          </ButtonLink>
          <ButtonLink href="/clientes/importar" tamanio="M" variante="outline" className="grow" icono={<FileSpreadsheet aria-hidden />}>
            Cargar varios
          </ButtonLink>
        </div>
      )}
      <SearchInput etiqueta="Buscar cliente por nombre o dirección" placeholder="Nombre o dirección" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      {filtrados.length === 0 ? (
        <EmptyState titulo={buscar ? `No encontramos ningún cliente con «${buscar}»` : "Todavía no hay clientes"} />
      ) : (
        <ListGroup>
          {filtrados.map((c) => (
            <ListRow
              key={c.id}
              href={paraPago ? `/clientes/${c.id}/pago` : `/clientes/${c.id}`}
              icono={<Store />}
              titulo={c.nombre}
              bajada={
                <>
                  {`${c.tubos === 1 ? "1 tubo" : `${c.tubos} tubos`}${c.direccion ? ` · ${c.direccion}` : ""}`}
                  {/* Debajo de la dirección: a la derecha apretaba el nombre ("Cervecería / Sur"). */}
                  {c.pagaAlquiler && (
                    <span className="mt-1 block">
                      <StatusBadge estado="info">Paga alquiler</StatusBadge>
                    </span>
                  )}
                </>
              }
            />
          ))}
        </ListGroup>
      )}
    </div>
  );
}
