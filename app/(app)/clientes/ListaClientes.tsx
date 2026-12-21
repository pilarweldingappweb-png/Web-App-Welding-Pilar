"use client";

import { useState } from "react";
import { FileSpreadsheet, Plus } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Paginador, usePaginas } from "@/components/ui/Paginador";
import { ListGroup, ListRow } from "@/components/ui/ListRow";
import { SearchInput } from "@/components/ui/SearchInput";
import { cn } from "@/lib/cn";
import { agruparLista, coincide, cumpleFiltro, usadosPrimero, type FilaCliente, type FiltroCliente } from "./lista";
import { CartelesCliente, CompletarDatos, FiltrosClientes } from "./piezas";
import { nombreParaMostrar } from "@/lib/nombre-cliente";

/** A partir de cuántos clientes en la lista aparecen las letras para saltar. */
const CON_LETRAS = 15;
/** Clientes por página (19/12, sin scroll infinito) y cuántos "usados" se muestran arriba. */
const POR_PAGINA = 10;
const USADOS = 5;

/**
 * Lista de clientes del celu (pruebas 5.1 y 5.2): buscador (nombre, razón social, dirección o CUIT), filtros con
 * contador, arriba los que se usan y después todos de la A a la Z con letras para saltar.
 */
export function ListaClientes({
  clientes,
  esDuenio,
  paraPago = false,
  filtroInicial = "todos",
}: {
  clientes: FilaCliente[];
  esDuenio: boolean;
  paraPago?: boolean;
  filtroInicial?: FiltroCliente;
}) {
  const [buscar, setBuscar] = useState("");
  const [filtro, setFiltroEstado] = useState<FiltroCliente>(esDuenio ? filtroInicial : "todos");
  // El filtro queda en la dirección: al volver de la ficha sigue elegido.
  function setFiltro(f: FiltroCliente) {
    setFiltroEstado(f);
    const url = new URL(window.location.href);
    if (f === "todos") url.searchParams.delete("filtro");
    else url.searchParams.set("filtro", f);
    window.history.replaceState(null, "", url);
  }

  const filtrados = clientes.filter((c) => cumpleFiltro(c, filtro) && coincide(c, buscar));
  // Solo los primeros: la lista completa está abajo, de la A a la Z (19/12, sin scroll infinito).
  const usados = !buscar.trim() && filtro === "todos" ? usadosPrimero(clientes, new Date()).slice(0, USADOS) : [];
  const mostrarUsados = usados.length > 0 && usados.length < clientes.length;
  const grupos = agruparLista(filtrados, filtro);
  const conLetras = filtrados.length >= CON_LETRAS && grupos.length > 3;
  // De a 10 por página; la página se arma con los grupos por letra de los que entran en ella.
  const ordenados = grupos.flatMap((g) => g.filas);
  const pag = usePaginas(ordenados, POR_PAGINA, `${filtro}|${buscar}`);
  const gruposPagina = agruparLista(pag.visibles, filtro);
  const href = (id: string) => (paraPago ? `/clientes/${id}/pago` : `/clientes/${id}`);
  const fila = (c: FilaCliente) => (
    <ListRow
      key={c.id}
      href={href(c.id)}
      titulo={nombreParaMostrar(c.nombre)}
      icono={<span className="text-cuerpo-l font-bold">{iniciales(c.nombre)}</span>}
      iconoTono={c.tubos > 0 ? "info" : "neutro"}
      iconoSoloAncho
      bajada={
        <>
          {`${c.tubos === 1 ? "1 tubo" : `${c.tubos} tubos`}${c.direccion ? ` · ${c.direccion}` : ""}`}
          {/* Debajo de la dirección: a la derecha apretaba el nombre ("Cervecería / Sur"). */}
          <CartelesCliente c={c} />
        </>
      }
    />
  );

  // La letra lleva a la página donde empieza esa letra y deja su título arriba.
  function irALetra(letra: string) {
    let antes = 0;
    for (const g of grupos) {
      if (g.letra === letra) break;
      antes += g.filas.length;
    }
    pag.irA(Math.floor(antes / POR_PAGINA));
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const titulo = document.getElementById(`letra-${letra}`);
        if (!titulo) return;
        titulo.scrollIntoView({ block: "start" });
        titulo.focus({ preventScroll: true });
      }),
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {paraPago && <p className="text-cuerpo-l font-bold">¿De qué cliente es el pago?</p>}
      {esDuenio && !paraPago && (
        // "+ Nuevo" y "Cargar varios" en una fila, sin partir palabras (rediseño 18/12). Con letra grande a 320 px
        // bajan de renglón enteros; por debajo de 360 px "Cargar varios" pierde el ícono para entrar.
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/clientes/nuevo?volver=%2Fclientes" aria-label="Cliente nuevo" tamanio="M" className="flex-auto px-4 whitespace-nowrap" icono={<Plus aria-hidden />}>
            Nuevo
          </ButtonLink>
          <ButtonLink
            href="/clientes/importar"
            variante="outline"
            tamanio="M"
            className="flex-auto px-4 whitespace-nowrap max-[22.4rem]:[&_svg]:hidden"
            icono={<FileSpreadsheet aria-hidden />}
          >
            Cargar varios
          </ButtonLink>
        </div>
      )}
      <SearchInput
        etiqueta={esDuenio ? "Buscar cliente por nombre, dirección o CUIT" : "Buscar cliente por nombre o dirección"}
        placeholder={esDuenio ? "Nombre, dirección o CUIT" : "Nombre o dirección"}
        value={buscar}
        onChange={(e) => setBuscar(e.target.value)}
      />
      {esDuenio && <FiltrosClientes clientes={clientes} filtro={filtro} onCambiar={setFiltro} />}
      <p aria-live="polite" className={cn("text-secundario text-tinta-media", !buscar.trim() && filtro === "todos" && "sr-only")}>
        {filtrados.length === 1 ? "1 cliente" : `${filtrados.length} clientes`}
        {(buscar.trim() || filtro !== "todos") && ` de ${clientes.length}`}
      </p>
      {filtro === "faltan" && !paraPago && filtrados.length > 0 && <CompletarDatos clientes={filtrados} />}

      {filtrados.length === 0 ? (
        <EmptyState
          titulo={
            buscar.trim()
              ? `No encontramos ningún cliente con «${buscar}»`
              : filtro === "faltan"
                ? "Todos los clientes tienen teléfono y ubicación"
                : filtro !== "todos"
                  ? "No hay clientes con ese filtro"
                  : "Todavía no hay clientes"
          }
        />
      ) : (
        <>
          {mostrarUsados && (
            <section aria-labelledby="clientes-usados" className="flex flex-col gap-2.5">
              <h2 id="clientes-usados" className="text-h2">
                Con tubos o atendidos hace poco
              </h2>
              <ListGroup>{usados.map(fila)}</ListGroup>
            </section>
          )}
          <section id="seccion-clientes-todos" aria-labelledby="clientes-todos" className="flex scroll-mt-4 flex-col gap-2.5">
            <h2 id="clientes-todos" className={cn("text-h2", !mostrarUsados && "sr-only")}>
              Todos, de la A a la Z
            </h2>
            {conLetras && (
              <nav aria-label="Ir a la letra" className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] compu:mx-0 compu:flex-wrap compu:px-0">
                {grupos.map((g) => (
                  <button
                    key={g.letra}
                    type="button"
                    onClick={() => irALetra(g.letra)}
                    aria-label={g.letra === "#" ? "Números y signos" : `Letra ${g.letra}`}
                    className="flex size-12 shrink-0 items-center justify-center rounded-boton-m border border-divisor bg-tarjeta text-boton-m font-bold text-tinta hover:bg-hover"
                  >
                    {g.letra}
                  </button>
                ))}
              </nav>
            )}
            {conLetras ? (
              gruposPagina.map((g) => (
                <div key={g.letra} className="flex flex-col gap-1.5">
                  <h3
                    id={`letra-${g.letra}`}
                    tabIndex={-1}
                    className="sticky top-[env(safe-area-inset-top)] z-10 -mx-1 scroll-mt-[env(safe-area-inset-top)] bg-papel px-1 py-1 text-cuerpo-l font-bold text-tinta-media outline-none"
                  >
                    {g.letra}
                  </h3>
                  <ListGroup>{g.filas.map(fila)}</ListGroup>
                </div>
              ))
            ) : (
              <ListGroup>{pag.visibles.map(fila)}</ListGroup>
            )}
            <Paginador paginas={pag} ancla="seccion-clientes-todos" nombre="clientes" />
          </section>
        </>
      )}
    </div>
  );
}

/** Rediseño 15/12: iniciales del cliente en el cuadrado de la fila ("Herrería López" → "HL"). */
function iniciales(nombre: string): string {
  const palabras = nombre.replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter((p) => p.length > 1 || /\d/.test(p));
  return ((palabras[0]?.[0] ?? "") + (palabras[1]?.[0] ?? "")).toUpperCase() || "·";
}
