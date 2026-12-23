"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FILTROS, esFiltro, type Filtro } from "./filtros";
import { SeleccionTubos } from "./SeleccionTubos";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, ArrowUpDown, Cylinder, Printer } from "lucide-react";
import { useAlMostrar } from "@/components/features/escaneo/useAlMostrar";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { LinkTextButton } from "@/components/ui/LinkText";
import { Paginador, usePaginas } from "@/components/ui/Paginador";
import { ListGroup, ListRow } from "@/components/ui/ListRow";
import { SearchInput } from "@/components/ui/SearchInput";
import { EstadoLinea, StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/cn";
import { normalizarCodigo, numeroGrabadoDeCodigo } from "@/lib/codigo";
import { estadoVisible, type EstadoTubo } from "@/lib/estados";
import { fechaAr, fechaCorta, hora } from "@/lib/fechas";
import { diasEntreFechas, TEXTO_MOVIMIENTO } from "@/lib/hoja-de-vida";
import { nombreParaMostrar } from "@/lib/nombre-cliente";
import { supabaseNavegador } from "@/lib/supabase/navegador";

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
  /** Cliente dueño del tubo; null = es nuestro. */
  duenio: string | null;
};

/** Lista de tubos del dueño (§9 compu "Tubos"): filtros con contador y búsqueda (también por lector USB). */
export function ListaTubos({
  tubos,
  hoy,
  avisoPhDias,
  buscarInicial,
  filtroInicial = "todos",
}: {
  tubos: FilaTubo[];
  hoy: string;
  avisoPhDias: number;
  buscarInicial: string;
  filtroInicial?: Filtro;
}) {
  // El filtro sale siempre de la dirección (?filtro=): Next 16 deja montada la pantalla al ir y volver, así que un
  // estado propio se quedaba con el primer filtro y los recuadros de Hoy abrían "Todos" (18/12). Un valor que no
  // existe es "Todos".
  const params = useSearchParams();
  const deUrl = params.get("filtro");
  const deDireccion: Filtro = deUrl === null ? filtroInicial : esFiltro(deUrl) ? deUrl : "todos";
  // 21/12: con Next 16.5 history.replaceState ya no actualiza useSearchParams y los botones no filtraban. El filtro
  // elegido acá vale mientras no navegues (cada navegación trae otro `params`): si después llegás desde un recuadro
  // de Hoy, con o sin ?filtro=, manda la dirección.
  const [elegidoAca, setElegidoAca] = useState<{ params: typeof params; filtro: Filtro } | null>(null);
  const filtro: Filtro = elegidoAca && elegidoAca.params === params ? elegidoAca.filtro : deDireccion;
  function elegirFiltro(f: Filtro) {
    setElegidoAca({ params, filtro: f });
    // Queda en la dirección (al volver de la ficha sigue elegido), sin recargar ni volver a pedir datos.
    const nuevos = new URLSearchParams(window.location.search);
    if (f === "todos") nuevos.delete("filtro");
    else nuevos.set("filtro", f);
    const q = nuevos.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${q ? `?${q}` : ""}`);
  }
  // Si llegás con un filtro (desde un recuadro del Inicio), el botón elegido queda a la vista en la fila.
  const refFiltros = useRef<HTMLDivElement>(null);
  useEffect(() => {
    refFiltros.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [filtro]);
  const [buscar, setBuscar] = useState(buscarInicial);
  const [elegido, setElegido] = useState<string | null>(null);
  const [seleccionando, setSeleccionando] = useState(false);
  // Next deja montada la pantalla al salir: al volver, no queda nada elegido de antes.
  useAlMostrar(() => setSeleccionando(false));
  const router = useRouter();

  const activos = useMemo(
    () => tubos.filter((t) => t.estado !== "baja"),
    [tubos],
  );
  const cumple = useMemo(() => {
    const porVencer = (t: FilaTubo) =>
      t.phVence !== null && diasEntreFechas(hoy, t.phVence) <= avisoPhDias;
    return (t: FilaTubo, f: Filtro) =>
      f === "todos" ||
      (f === "fuera"
        ? t.estado === "recarga" || t.estado === "prueba"
        : f === "ph"
            ? porVencer(t)
            : f === "ajenos"
            ? t.duenio !== null
            : t.estado === f);
  }, [hoy, avisoPhDias]);

  const texto = normalizarCodigo(buscar);
  const filtrados = activos.filter(
    (t) =>
      cumple(t, filtro) &&
      (!texto ||
        t.codigo.toUpperCase().includes(texto) ||
        (t.numeroGrabado ?? "").includes(texto) ||
        (t.cliente ?? "").toUpperCase().includes(buscar.trim().toUpperCase()) ||
        (t.duenio ?? "").toUpperCase().includes(buscar.trim().toUpperCase()) ||
        t.gas.toUpperCase().includes(buscar.trim().toUpperCase())),
  );
  const bajas = tubos.length - activos.length;
  // Celu: de a 10 tubos por página (19/12, sin scroll infinito). Vuelve a la primera al cambiar filtro o búsqueda.
  const paginasCelu = usePaginas(filtrados, 10, `${filtro}|${buscar}`);

  return (
    <div className="flex flex-col gap-4">
      <form
        role="search"
        onSubmit={(e) => {
          // El lector USB escribe el código y manda Enter: si es un solo tubo, se abre qué hacer con él.
          e.preventDefault();
          if (seleccionando) return;
          const exactos = activos.filter(
            (t) =>
              t.codigo.toUpperCase() === texto || t.numeroGrabado === texto || numeroGrabadoDeCodigo(texto) === t.numeroGrabado,
          );
          if (exactos.length === 1) router.push(`/tubos/${exactos[0]!.id}/accion`);
        }}
      >
        <SearchInput
          etiqueta="Buscar tubo, cliente o gas"
          placeholder="Código, cliente o gas"
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
        />
      </form>
      {/* Una sola fila que se desliza de costado (antes eran 3 renglones antes de la lista); en la compu, todos a la vista. */}
      <div
        className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] compu:mx-0 compu:flex-wrap compu:overflow-visible compu:px-0"
        ref={refFiltros}
        role="group"
        aria-label="Filtrar tubos"
      >
        {FILTROS.map((f) => {
          const n = activos.filter((t) => cumple(t, f.valor)).length;
          return (
            <button
              key={f.valor}
              type="button"
              aria-pressed={filtro === f.valor}
              onClick={() => elegirFiltro(f.valor)}
              className={cn(
                "relative inline-flex min-h-12 shrink-0 items-center gap-2 rounded-chip border px-4 text-boton-s font-bold whitespace-nowrap transition-colors duration-100",
                filtro === f.valor
                  ? "border-marca-oscuro bg-marca-oscuro text-blanco"
                  : "border-borde bg-tarjeta text-tinta hover:bg-hover",
              )}
            >
              {f.texto}
            <span className="sr-only"> · </span>
              <span className={cn("min-w-6 rounded-full px-1.5 py-0.5 text-center text-secundario tabular-nums", filtro === f.valor ? "bg-blanco/20" : "bg-divisor text-tinta-media")}>{n}</span>
            </button>
          );
        })}
      </div>
      {seleccionando ? (
        <SeleccionTubos visibles={filtrados} tubos={activos} hoy={hoy} clave={`${filtro}|${buscar}`} onSalir={() => setSeleccionando(false)} />
      ) : filtrados.length === 0 ? (
        <EmptyState
          titulo="No hay tubos con ese filtro"
          bajada={buscar ? `Nada coincide con «${buscar}».` : undefined}
          accion={
            <Button
              variante="outline"
              tamanio="M"
              onClick={() => {
                setBuscar("");
                elegirFiltro("todos");
              }}
            >
              Ver todos los tubos
            </Button>
          }
        />
      ) : (
        <>
          <LinkTextButton className="-my-2 self-start" onClick={() => setSeleccionando(true)}>
            Seleccionar varios
          </LinkTextButton>
          <ListGroup id="lista-tubos" className="scroll-mt-4 compu:hidden">
            {paginasCelu.visibles.map((t) => {
              const dias = Math.max(
                0,
                diasEntreFechas(fechaAr(t.desde), hoy),
              );
              return (
                <ListRow
                  key={t.id}
                  href={`/tubos/${t.id}`}
                  titulo={<span className="codigo">{t.codigo}</span>}
                  icono={<Cylinder strokeWidth={2.2} />}
                  iconoTono={estadoVisible(t, hoy).tono}
                  bajada={
                    <>
                      {`${t.gas}${t.capacidad ? ` · ${t.capacidad}` : ""} · ${dias === 0 ? "desde hoy" : `hace ${dias} ${dias === 1 ? "día" : "días"}`}`}
                      {t.duenio && <span className="block font-bold text-tinta-media">Es de {t.duenio}</span>}
                      {/* El estado abajo, a la izquierda y en un renglón: la pastilla a la derecha se partía en dos (QA 14/12). */}
                      <EstadoLinea estado={estadoVisible(t, hoy).tono} className="mt-0.5">
                        {estadoVisible(t, hoy).texto}
                      </EstadoLinea>
                    </>
                  }
                />
              );
            })}
          </ListGroup>
          <Paginador paginas={paginasCelu} ancla="lista-tubos" nombre="tubos" className="compu:hidden" />
          <TablaTubos
            tubos={filtrados}
            hoy={hoy}
            elegido={elegido}
            onElegir={setElegido}
            clave={`${filtro}|${buscar}`}
          />
        </>
      )}
      {bajas > 0 && (
        <p className="text-secundario text-tinta-media">
          {bajas === 1
            ? "1 tubo dado de baja no se cuenta."
            : `${bajas} tubos dados de baja no se cuentan.`}
        </p>
      )}
    </div>
  );
}

const dia = (f: string) =>
  `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

type Columna = "codigo" | "gas" | "estado" | "desde" | "dias" | "ph";
const COLUMNAS: { id: Columna; texto: string; derecha?: boolean }[] = [
  { id: "codigo", texto: "Tubo" },
  { id: "gas", texto: "Gas" },
  { id: "estado", texto: "Estado" },
  { id: "desde", texto: "Desde" },
  { id: "dias", texto: "Días", derecha: true },
  { id: "ph", texto: "Prueba hasta" },
];

/** Valor para ordenar una columna (los que no tienen dato, siempre al final). */
function valorOrden(t: FilaTubo, c: Columna, hoy: string): string | number | null {
  switch (c) {
    case "codigo":
      return t.codigo;
    case "gas":
      return `${t.gas} ${t.capacidad ?? ""}`;
    case "estado":
      return estadoVisible(t, hoy).texto;
    case "desde":
      return t.desde;
    case "dias":
      return diasEntreFechas(fechaAr(t.desde), hoy);
    case "ph":
      return t.phVence;
  }
}

/** Compu: tabla ancha con la fila elegida resaltada y la ficha al costado (prueba 9.3). Se ordena por columna (QA 18/12, F-02). */
function TablaTubos({
  tubos,
  hoy,
  elegido,
  onElegir,
  clave,
}: {
  tubos: FilaTubo[];
  hoy: string;
  elegido: string | null;
  onElegir: (id: string) => void;
  clave: string;
}) {
  const [orden, setOrden] = useState<{ col: Columna; sube: boolean } | null>(null);
  const filas = useMemo(() => {
    if (!orden) return tubos;
    return [...tubos].sort((a, b) => {
      const va = valorOrden(a, orden.col, hoy);
      const vb = valorOrden(b, orden.col, hoy);
      if (va === null || vb === null) return va === vb ? 0 : va === null ? 1 : -1;
      const c = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), "es", { numeric: true });
      return orden.sube ? c : -c;
    });
  }, [tubos, orden, hoy]);
  // De a 10 filas por página (19/12, sin scroll infinito); al reordenar vuelve a la primera.
  const pag = usePaginas(filas, 10, `${clave}|${orden?.col ?? ""}|${orden?.sube ?? ""}`);
  const actual = tubos.find((t) => t.id === elegido) ?? pag.visibles[0] ?? filas[0]!;
  return (
    <div className="hidden items-start gap-6 compu:flex">
      <div id="tabla-tubos" className="flex min-w-0 flex-1 scroll-mt-28 flex-col gap-4">
      <div className="min-w-0 overflow-x-auto rounded-tarjeta border border-divisor bg-tarjeta">
        <table className="w-full text-left text-cuerpo">
          <thead className="text-secundario text-tinta-media">
            <tr>
              {COLUMNAS.map((c) => {
                const activa = orden?.col === c.id;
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
                      onClick={() => setOrden(activa && orden.sube ? { col: c.id, sube: false } : activa ? null : { col: c.id, sube: true })}
                      className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-boton-s px-2 whitespace-nowrap hover:bg-hover active:bg-hover", activa && "text-tinta")}
                    >
                      {c.texto}
                      <Icono aria-hidden className={cn("size-4", !activa && "opacity-50")} />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-divisor">
            {pag.visibles.map((t) => {
              const dias = Math.max(
                0,
                diasEntreFechas(fechaAr(t.desde), hoy),
              );
              const sel = t.id === actual.id;
              return (
                <tr
                  key={t.id}
                  aria-selected={sel}
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest("a")) return;
                    onElegir(t.id);
                  }}
                  className={cn("cursor-pointer", sel ? "bg-seleccion shadow-[inset_0.25rem_0_0_var(--color-marca-oscuro)]" : "hover:bg-hover")}
                >
                  <td className="px-4 py-2">
                    {/* Link a la hoja de vida: con clic medio o Ctrl se abre en otra pestaña; el clic común elige la fila. */}
                    <Link
                      href={`/tubos/${t.id}`}
                      onClick={(e) => {
                        if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
                        e.preventDefault();
                        onElegir(t.id);
                      }}
                      className="codigo inline-flex min-h-12 items-center text-left font-bold underline-offset-4 hover:underline"
                    >
                      {t.codigo}
                    </Link>
                    {t.duenio && <p className="pb-1 text-secundario text-tinta-media">Es de {t.duenio}</p>}
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap">
                    {t.gas}
                    {t.capacidad ? ` · ${t.capacidad}` : ""}
                  </td>
                  <td className="px-4 py-2">
                    {/* Una sola columna de estado (antes "Dónde está" y "Estado" repetían lo mismo y la tabla no entraba). */}
                    <EstadoLinea estado={estadoVisible(t, hoy).tono}>{estadoVisible(t, hoy).texto}</EstadoLinea>
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap tabular-nums">
                    {dia(fechaAr(t.desde))}
                  </td>
                  <td className="cifra px-4 py-2 text-right">{dias}</td>
                  {/* Prueba vencida en rojo (rediseño 18/12). */}
                  <td className={cn("px-4 py-2 whitespace-nowrap tabular-nums", t.phVence && t.phVence < hoy && "font-bold text-peligro-texto")}>
                    {t.phVence ? dia(t.phVence) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Paginador paginas={pag} ancla="tabla-tubos" nombre="tubos" className="self-center w-full max-w-[32rem]" />
      </div>
      <aside
        aria-label={`Ficha de ${actual.codigo}`}
        className="sticky top-6 flex w-80 shrink-0 flex-col gap-3 rounded-tarjeta border border-divisor bg-tarjeta p-5"
      >
        <p className="codigo text-h2 font-bold">{actual.codigo}</p>
        <p className="text-cuerpo text-tinta-media">
          {actual.gas}
          {actual.capacidad ? ` · ${actual.capacidad}` : ""}
          {actual.numeroGrabado ? ` · N° ${actual.numeroGrabado}` : ""}
        </p>
        {actual.duenio && <p className="text-cuerpo font-bold">Es de {actual.duenio}</p>}
        <StatusBadge estado={estadoVisible(actual, hoy).tono}>{estadoVisible(actual, hoy).texto}</StatusBadge>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-cuerpo">
          <dt className="text-tinta-media">Desde</dt>
          <dd className="tabular-nums">{dia(fechaAr(actual.desde))}</dd>
          <dt className="text-tinta-media">Prueba hasta</dt>
          <dd className={cn("tabular-nums", actual.phVence && actual.phVence < hoy && "font-bold text-peligro-texto")}>
            {actual.phVence ? dia(actual.phVence) : "Sin dato"}
          </dd>
        </dl>
        <UltimoMovimiento tuboId={actual.id} />
        {/* Acciones del tubo elegido (rediseño 18/12). "Mandar a prueba" está entre las opciones de Registrar movimiento. */}
        <ButtonLink href={`/tubos/${actual.id}/accion`} variante="dark" tamanio="M">
          Registrar movimiento
        </ButtonLink>
        <ButtonLink href={`/tubos/${actual.id}`} variante="outline" tamanio="M">
          Ver hoja de vida
        </ButtonLink>
        <Link
          href={`/api/tubos/${actual.id}/etiqueta`}
          prefetch={false}
          target="_blank"
          className="inline-flex min-h-12 items-center gap-2 text-cuerpo font-bold underline underline-offset-4"
        >
          <Printer aria-hidden className="size-5" />
          Imprimir etiqueta
        </Link>
      </aside>
    </div>
  );
}

/** Último movimiento del tubo elegido en la ficha de la compu: se pide al elegirlo. */
function UltimoMovimiento({ tuboId }: { tuboId: string }) {
  const [mov, setMov] = useState<{ id: string; texto: string; cuando: string } | null | undefined>(undefined);
  useEffect(() => {
    let vigente = true;
    void supabaseNavegador()
      .from("movimientos")
      .select("tipo, ocurrido_en, clientes(nombre)")
      .eq("tubo_id", tuboId)
      .order("ocurrido_en", { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (!vigente) return;
        const m = data?.[0];
        setMov(
          m
            ? {
                id: tuboId,
                texto: `${TEXTO_MOVIMIENTO[m.tipo]}${m.clientes?.nombre ? ` · ${nombreParaMostrar(m.clientes.nombre)}` : ""}`,
                // Hora de 24 h, como en el resto de la app ("p. m." solo aparecía acá, auditoría UX 20/12).
                cuando: `${fechaCorta(new Date(m.ocurrido_en))} ${hora(new Date(m.ocurrido_en))}`,
              }
            : null,
        );
      });
    return () => {
      vigente = false;
    };
  }, [tuboId]);
  const actual = mov && mov.id === tuboId ? mov : mov === null ? null : undefined;
  return (
    <div className="rounded-boton-m bg-hover px-3 py-2.5 text-cuerpo">
      <p className="text-secundario text-tinta-media">Último movimiento</p>
      {actual === undefined ? (
        <p className="text-tinta-suave">Buscando…</p>
      ) : actual === null ? (
        <p>Sin movimientos todavía</p>
      ) : (
        <>
          <p className="font-bold">{actual.texto}</p>
          <p className="text-secundario text-tinta-media tabular-nums">{actual.cuando}</p>
        </>
      )}
    </div>
  );
}
