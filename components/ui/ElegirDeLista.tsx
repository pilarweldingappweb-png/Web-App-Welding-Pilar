"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { LinkTextButton } from "./LinkText";
import { ListGroup, ListRow } from "./ListRow";
import { SearchInput } from "./SearchInput";

export type OpcionCliente = { id: string; nombre: string };

const plano = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Elegir un cliente escribiendo parte del nombre. Muestra pocos a la vez para no obligar a bajar. */
export function ElegirDeLista({ clientes, elegido, onElegir, error }: { clientes: OpcionCliente[]; elegido: string | null; onElegir: (id: string | null) => void; error?: string }) {
  const [buscar, setBuscar] = useState("");
  const actual = clientes.find((c) => c.id === elegido);
  if (actual) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-3 rounded-boton-m border-2 border-marca-oscuro bg-tarjeta px-4 py-1">
        <span className="flex min-w-0 items-center gap-2 text-cuerpo-l font-bold">
          <Check aria-hidden className="size-6 shrink-0 text-ok" />
          <span className="min-w-0 [overflow-wrap:anywhere]">{actual.nombre}</span>
        </span>
        <LinkTextButton onClick={() => onElegir(null)}>Cambiar</LinkTextButton>
      </div>
    );
  }
  const t = plano(buscar.trim());
  const lista = t ? clientes.filter((c) => plano(c.nombre).includes(t)) : [];
  return (
    <div className="flex flex-col gap-2">
      <SearchInput etiqueta="Buscar cliente" placeholder="Escribí el nombre" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      {error && (
        <p role="alert" className="text-secundario font-bold text-peligro-texto">
          {error}
        </p>
      )}
      {t && lista.length === 0 && <p className="text-cuerpo text-tinta-media">Ningún cliente coincide con «{buscar.trim()}».</p>}
      {lista.length > 0 && (
        <ListGroup>
          {lista.slice(0, 5).map((c) => (
            <ListRow
              key={c.id}
              titulo={c.nombre}
              onClick={() => {
                setBuscar("");
                onElegir(c.id);
              }}
            />
          ))}
        </ListGroup>
      )}
      {lista.length > 5 && <p className="text-secundario text-tinta-media">Hay {lista.length - 5} más: escribí un poco más del nombre.</p>}
    </div>
  );
}
