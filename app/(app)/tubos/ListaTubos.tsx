"use client";

import { useMemo, useState } from "react";
import { Plus, ScanLine } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListGroup, ListRow } from "@/components/ui/ListRow";
import { SearchInput } from "@/components/ui/SearchInput";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/cn";
import { normalizarCodigo } from "@/lib/codigo";
import { ESTADOS_TUBO, textoEstado, type EstadoTubo } from "@/lib/estados";
import { diasEntreFechas } from "@/lib/hoja-de-vida";

export type FilaTubo = {
  id: string;
  codigo: string;
  numeroGrabado: string | null;
  estado: EstadoTubo;
  desde: string;
  phVence: string | null;
  capacidad: string | null;
  gas: string;
  cliente: string | null;
};

type Filtro = "todos" | "cliente" | "galpon_lleno" | "galpon_vacio" | "fuera" | "ph";

const FILTROS: { valor: Filtro; texto: string }[] = [
  { valor: "todos", texto: "Todos" },
  { valor: "cliente", texto: "En clientes" },
  { valor: "galpon_lleno", texto: "Llenos" },
  { valor: "galpon_vacio", texto: "Vacíos" },
  { valor: "fuera", texto: "Recarga, prueba y camión" },
  { valor: "ph", texto: "Prueba por vencer" },
];

/** Lista de tubos del dueño (§9 compu "Tubos"): filtros con contador y búsqueda (también por lector USB). */
export function ListaTubos({ tubos, hoy, avisoPhDias, buscarInicial }: { tubos: FilaTubo[]; hoy: string; avisoPhDias: number; buscarInicial: string }) {
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [buscar, setBuscar] = useState(buscarInicial);

  const activos = useMemo(() => tubos.filter((t) => t.estado !== "baja"), [tubos]);
  const cumple = useMemo(() => {
    const porVencer = (t: FilaTubo) => t.phVence !== null && diasEntreFechas(hoy, t.phVence) <= avisoPhDias;
    return (t: FilaTubo, f: Filtro) =>
      f === "todos" ||
      (f === "fuera" ? ["recarga", "prueba", "camion"].includes(t.estado) : f === "ph" ? porVencer(t) : t.estado === f);
  }, [hoy, avisoPhDias]);

  const texto = normalizarCodigo(buscar);
  const filtrados = activos.filter(
    (t) =>
      cumple(t, filtro) &&
      (!texto ||
        t.codigo.toUpperCase().includes(texto) ||
        (t.numeroGrabado ?? "").includes(texto) ||
        (t.cliente ?? "").toUpperCase().includes(buscar.trim().toUpperCase()) ||
        t.gas.toUpperCase().includes(buscar.trim().toUpperCase())),
  );
  const bajas = tubos.length - activos.length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/escanear?censo=1" tamanio="M" icono={<Plus aria-hidden />}>
          Agregar tubos
        </ButtonLink>
        <ButtonLink href="/escanear" variante="outline" tamanio="M" icono={<ScanLine aria-hidden />}>
          Escanear
        </ButtonLink>
      </div>
      <SearchInput etiqueta="Buscar tubo, cliente o gas" placeholder="Código, número grabado, cliente o gas" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar tubos">
        {FILTROS.map((f) => {
          const n = activos.filter((t) => cumple(t, f.valor)).length;
          return (
            <button
              key={f.valor}
              type="button"
              aria-pressed={filtro === f.valor}
              onClick={() => setFiltro(f.valor)}
              className={cn(
                "min-h-12 rounded-full border-[1.5px] px-4 text-boton-s font-bold",
                filtro === f.valor ? "border-tinta bg-tinta text-tarjeta" : "border-borde bg-tarjeta text-tinta hover:bg-hover",
              )}
            >
              {f.texto} · {n}
            </button>
          );
        })}
      </div>
      {filtrados.length === 0 ? (
        <EmptyState titulo="No hay tubos con ese filtro" bajada={buscar ? `Nada coincide con «${buscar}».` : undefined} />
      ) : (
        <ListGroup>
          {filtrados.map((t) => {
            const dias = Math.max(0, diasEntreFechas(t.desde.slice(0, 10), hoy));
            return (
              <ListRow
                key={t.id}
                href={`/tubos/${t.id}`}
                titulo={<span className="codigo">{t.codigo}</span>}
                bajada={`${t.gas}${t.capacidad ? ` · ${t.capacidad}` : ""} · ${dias === 0 ? "desde hoy" : `hace ${dias} ${dias === 1 ? "día" : "días"}`}`}
                extra={<StatusBadge estado={ESTADOS_TUBO[t.estado].tono}>{textoEstado(t.estado, t.cliente)}</StatusBadge>}
              />
            );
          })}
        </ListGroup>
      )}
      {bajas > 0 && <p className="text-secundario text-tinta-media">{bajas === 1 ? "1 tubo dado de baja no se cuenta." : `${bajas} tubos dados de baja no se cuentan.`}</p>}
    </div>
  );
}
