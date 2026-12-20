"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MapPin, MapPinOff, X } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { LeyendaMapa, MarcaMapa, MarcaPrueba, TEXTO_ALQUILER, TEXTO_PRUEBA } from "@/components/ui/MarcaMapa";
import { MapView, type PruebaPunto, type PuntoMapa } from "@/components/ui/MapView";
import { cn } from "@/lib/cn";
import { PILAR } from "@/lib/geo";
import { SumarAlRecorrido } from "../avisos/SumarAlRecorrido";

export type ClienteMapa = {
  id: string;
  nombre: string;
  direccion: string | null;
  lat: number | null;
  lng: number | null;
  tubos: number;
  /** null para el empleado (no ve condiciones de alquiler). */
  pagaAlquiler: boolean | null;
  prueba: PruebaPunto;
};

const forma = (c: ClienteMapa) => (c.pagaAlquiler === null ? "neutro" : c.pagaAlquiler ? "cuadrado" : "circulo");
const tubos = (n: number) => (n === 1 ? "1 tubo" : `${n} tubos`);

/** Renglón "Tiene N tubos · Paga alquiler", con la misma marca del pin. */
function Resumen({ c, tiene = false, sinMarca = false }: { c: ClienteMapa; tiene?: boolean; sinMarca?: boolean }) {
  const f = forma(c);
  const cuantos = tiene ? `Tiene ${tubos(c.tubos)}` : tubos(c.tubos);
  // Sin marca va como un solo texto: el "·" nunca queda colgando al final de un renglón (QA 13/12).
  if (sinMarca || f === "neutro") {
    return <span className="block text-secundario text-tinta-media">{f === "neutro" ? cuantos : `${cuantos} · ${TEXTO_ALQUILER[f]}`}</span>;
  }
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-secundario text-tinta-media">
      <span>{cuantos}</span>
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden>·</span>
        <MarcaMapa forma={f} />
        {TEXTO_ALQUILER[f]}
      </span>
    </span>
  );
}

function AvisoPrueba({ prueba, sinMarca = false }: { prueba: Exclude<PruebaPunto, null>; sinMarca?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-secundario font-bold", prueba === "vencida" ? "text-peligro-texto" : "text-alerta-texto")}>
      {!sinMarca && <MarcaPrueba prueba={prueba} />}
      {TEXTO_PRUEBA[prueba]}
    </span>
  );
}

/** Tarjeta fija del cliente elegido: debajo del mapa en el celu y en la columna derecha en la compu, nunca encima del mapa. */
function Tarjeta({ c, esDuenio, parada, onCerrar }: { c: ClienteMapa; esDuenio: boolean; parada?: number; onCerrar: () => void }) {
  return (
    <section
      id="tarjeta-cliente"
      aria-label={`Cliente elegido: ${c.nombre}`}
      className="flex scroll-mb-[calc(7.5rem+env(safe-area-inset-bottom))] flex-col gap-3 rounded-tarjeta border border-divisor bg-tarjeta p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-h2 [overflow-wrap:anywhere]">{c.nombre}</h2>
          <Resumen c={c} tiene />
          {c.prueba && <AvisoPrueba prueba={c.prueba} />}
        </div>
        <button
          type="button"
          aria-label="Cerrar la tarjeta"
          onClick={onCerrar}
          className="-mt-1 -mr-1 flex size-12 shrink-0 items-center justify-center rounded-boton-s hover:bg-hover"
        >
          <X aria-hidden className="size-6" />
        </button>
      </div>
      <ButtonLink href={`/clientes/${c.id}`} tamanio="M" ancho>
        Ver ficha
      </ButtonLink>
      <div className="flex flex-wrap items-center gap-x-5">
        {esDuenio && <SumarAlRecorrido key={c.id} clienteId={c.id} yaEsta={parada !== undefined} />}
        {c.lat != null && c.lng != null && (
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center gap-1.5 text-cuerpo font-bold underline underline-offset-4"
          >
            <MapPin aria-hidden className="size-5" />
            Cómo llegar
          </a>
        )}
      </div>
    </section>
  );
}

/** Mapa (§9, compu §Mapa): un punto por cliente con tubos (pruebas 8.14–8.16). */
/**
 * Por qué no están todos: el mapa muestra solo los clientes con tubos tuyos, y los que no tienen
 * ubicación van en la lista con "Sin ubicación" (no desaparecen sin aviso).
 */
function ResumenMapa({ clientes, sinTubos }: { clientes: ClienteMapa[]; sinTubos: number }) {
  const sinUbicacion = clientes.filter((c) => c.lat == null || c.lng == null).length;
  const partes = [`${clientes.length === 1 ? "1 cliente tiene" : `${clientes.length} clientes tienen`} tubos tuyos.`];
  if (sinUbicacion > 0) partes.push(`${sinUbicacion === 1 ? "1 no tiene ubicación y no sale" : `${sinUbicacion} no tienen ubicación y no salen`} en el mapa: abrilo y cargá la dirección.`);
  if (sinTubos > 0) partes.push(`${sinTubos === 1 ? "1 cliente sin tubos no aparece" : `${sinTubos} clientes sin tubos no aparecen`}.`);
  return <p className="text-secundario text-tinta-media">{partes.join(" ")}</p>;
}

export function Mapa({
  clientes,
  esDuenio,
  sinTubos = 0,
  grises = [],
  enRecorrido = {},
}: {
  clientes: ClienteMapa[];
  esDuenio: boolean;
  sinTubos?: number;
  /** Clientes con parada pendiente hoy y su número: el pin lleva el número, como en el recorrido. */
  enRecorrido?: Record<string, number>;
  /** Clientes ubicados, en gris, cuando ninguno tiene tubos. */
  grises?: { id: string; nombre: string; lat: number; lng: number }[];
}) {
  const [elegido, setElegido] = useState<string | null>(null);
  const lista = useRef<HTMLUListElement>(null);
  const caja = useRef<HTMLDivElement>(null);
  const conUbicacion = clientes.filter((c) => c.lat != null && c.lng != null);
  const puntos: PuntoMapa[] = conUbicacion.map((c) => ({
    id: c.id,
    lat: c.lat!,
    lng: c.lng!,
    forma: forma(c),
    prueba: c.prueba,
    numero: enRecorrido[c.id],
    etiqueta: enRecorrido[c.id] ? `${enRecorrido[c.id]}. ${c.nombre}` : c.nombre,
  }));
  const actual = clientes.find((c) => c.id === elegido) ?? null;

  // Desde un pin: la fila se resalta y, si la lista tiene su propio scroll (compu), queda a la vista.
  const desdePin = useCallback((id: string) => setElegido(id), []);
  useEffect(() => {
    const ul = lista.current;
    const fila = elegido ? ul?.querySelector<HTMLElement>(`[data-cliente="${elegido}"]`) : null;
    if (!ul || !fila || ul.scrollHeight <= ul.clientHeight) return;
    const arriba = fila.offsetTop;
    if (arriba < ul.scrollTop || arriba + fila.offsetHeight > ul.scrollTop + ul.clientHeight) {
      ul.scrollTo({
        top: arriba - 8,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
    }
  }, [elegido]);
  // En el celu: la tarjeta entera a la vista arriba del menú, sin que el pin (al centro del mapa) se vaya de la pantalla.
  useEffect(() => {
    const tarjeta = elegido ? document.getElementById("tarjeta-cliente") : null;
    const mapa = caja.current;
    if (!tarjeta || !mapa || !window.matchMedia("(max-width: 63.99rem)").matches) return;
    const menu = Array.from(document.querySelectorAll('nav[aria-label="Menú principal"]')).find((n) => n.getBoundingClientRect().height > 0);
    const libre = window.innerHeight - (menu?.getBoundingClientRect().height ?? 0) - 8;
    const m = mapa.firstElementChild?.getBoundingClientRect() ?? mapa.getBoundingClientRect();
    const t = tarjeta.getBoundingClientRect();
    const paraVerTarjeta = t.bottom - libre;
    const paraVerPin = m.top + m.height / 2 - 48;
    const mover = Math.min(paraVerTarjeta, paraVerPin);
    // Si el mapa quedó arriba de la pantalla (se eligió desde la lista), se vuelve hasta él.
    const delta = m.top < 0 ? Math.max(m.top - 16, mover) : Math.max(0, mover);
    if (Math.abs(delta) > 4) window.scrollBy({ top: delta, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [elegido]);

  // Desde la lista: el efecto de arriba sube hasta el mapa y la tarjeta.
  const desdeFila = (id: string) => setElegido(id);

  if (clientes.length === 0)
    return (
      <div className="flex flex-col gap-4 compu:flex-row compu:items-start">
        <MapView
          centro={grises[0] ? { lat: grises[0].lat, lng: grises[0].lng } : PILAR}
          zoom={13}
          puntos={grises.map((g) => ({ id: g.id, lat: g.lat, lng: g.lng, forma: "neutro", hecha: true, etiqueta: g.nombre }))}
          verTodos={grises.length > 0}
          className="h-[40dvh] min-h-60 w-full min-w-0 overflow-hidden rounded-tarjeta border border-divisor bg-mapa compu:h-[max(30rem,calc(100dvh-16rem))] compu:flex-1"
        />
        <div className="compu:w-96">
          <EmptyState
            titulo="Ningún cliente tiene tubos ahora"
            bajada={grises.length > 0 ? "En gris, los clientes que tienen ubicación." : undefined}
            accion={
              <ButtonLink href="/escanear" variante="outline" tamanio="M">
                Escanear un tubo
              </ButtonLink>
            }
          />
        </div>
      </div>
    );

  return (
    <div className="flex flex-col gap-4 compu:flex-row compu:items-start">
      <div ref={caja} className="flex min-w-0 scroll-mt-4 flex-col gap-3 compu:flex-1">
        <MapView
          centro={conUbicacion[0] ? { lat: conUbicacion[0].lat!, lng: conUbicacion[0].lng! } : PILAR}
          zoom={13}
          puntos={puntos}
          seleccionado={elegido}
          verTodos
          onPunto={desdePin}
          className="h-[40dvh] min-h-60 w-full overflow-hidden rounded-tarjeta border border-divisor bg-mapa compu:h-[max(30rem,calc(100dvh-16rem))]"
        />
      </div>

      <div className="flex min-w-0 flex-col gap-3 compu:w-96">
        {actual && <Tarjeta c={actual} esDuenio={esDuenio} parada={enRecorrido[actual.id]} onCerrar={() => setElegido(null)} />}
        {esDuenio && <LeyendaMapa />}
        <ResumenMapa clientes={clientes} sinTubos={sinTubos} />
        <ul
          ref={lista}
          className="relative flex flex-col divide-y divide-divisor rounded-tarjeta border border-divisor bg-tarjeta compu:max-h-[max(30rem,calc(100dvh-16rem))] compu:overflow-y-auto"
          aria-label="Clientes con tubos"
        >
          {clientes.map((c) => {
            const sinUbicacion = c.lat == null || c.lng == null;
            const f = forma(c);
            return (
              <li key={c.id} data-cliente={c.id}>
                {sinUbicacion ? (
                  <Link href={`/clientes/${c.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-hover">
                    <MapPinOff aria-hidden className="size-5 shrink-0 text-tinta-suave" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-cuerpo font-bold">{c.nombre}</span>
                      <span className="block text-secundario text-tinta-media">Sin ubicación · {tubos(c.tubos)}</span>
                    </span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => desdeFila(c.id)}
                    aria-pressed={elegido === c.id}
                    className={cn(
                      "flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-hover",
                      elegido === c.id && "bg-seleccion shadow-[inset_0.25rem_0_0_var(--color-marca-oscuro)] hover:bg-seleccion",
                    )}
                  >
                    <MarcaMapa forma={f} prueba={c.prueba} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="block text-cuerpo font-bold">{c.nombre}</span>
                      {/* La marca de la izquierda ya dice alquiler y prueba: acá van las palabras. */}
                      <Resumen c={c} sinMarca />
                      {c.prueba && <AvisoPrueba prueba={c.prueba} sinMarca />}
                      {enRecorrido[c.id] && <span className="block text-secundario font-bold text-ok-texto">Parada {enRecorrido[c.id]} del recorrido de hoy</span>}
                    </span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
