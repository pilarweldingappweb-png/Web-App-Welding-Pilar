"use client";

import { useState } from "react";
import Link from "next/link";
import { MapPinOff, X } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { MapView, type FormaPunto, type PuntoMapa } from "@/components/ui/MapView";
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
  estado: "sin_cargo" | "cobrando" | "prueba" | null;
};

const FORMA: Record<NonNullable<ClienteMapa["estado"]>, FormaPunto> = { sin_cargo: "circulo", cobrando: "cuadrado", prueba: "rombo" };
const TEXTO: Record<NonNullable<ClienteMapa["estado"]>, string> = { sin_cargo: "Sin alquiler", cobrando: "Paga alquiler", prueba: "Prueba por vencer" };
const SIMBOLO: Record<NonNullable<ClienteMapa["estado"]>, string> = { sin_cargo: "●", cobrando: "■", prueba: "◆" };

/** Mapa (§9, compu §Mapa): un punto por cliente con tubos (pruebas 8.14–8.16). */
export function Mapa({ clientes, esDuenio }: { clientes: ClienteMapa[]; esDuenio: boolean }) {
  const [elegido, setElegido] = useState<string | null>(null);
  const conUbicacion = clientes.filter((c) => c.lat != null && c.lng != null);
  const puntos: PuntoMapa[] = conUbicacion.map((c) => ({ id: c.id, lat: c.lat!, lng: c.lng!, forma: c.estado ? FORMA[c.estado] : "circulo", etiqueta: c.nombre }));
  const actual = clientes.find((c) => c.id === elegido) ?? null;

  if (clientes.length === 0) return <EmptyState titulo="Ningún cliente tiene tubos ahora" />;

  return (
    <div className="flex flex-col gap-4 compu:flex-row compu:items-start">
      <div className="relative min-w-0 compu:flex-1">
        <MapView
          centro={actual?.lat != null && actual.lng != null ? { lat: actual.lat, lng: actual.lng } : conUbicacion[0] ? { lat: conUbicacion[0].lat!, lng: conUbicacion[0].lng! } : PILAR}
          zoom={13}
          puntos={puntos}
          onPunto={setElegido}
          className="h-[22rem] w-full overflow-hidden rounded-tarjeta bg-mapa compu:h-[36rem]"
        />
        {actual && (
          <div role="dialog" aria-label={actual.nombre} className="absolute inset-x-3 bottom-3 z-[500] flex flex-col gap-2 rounded-tarjeta border-[1.5px] border-borde bg-tarjeta p-4 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-cuerpo-l font-bold">{actual.nombre}</p>
                <p className="text-secundario text-tinta-media">
                  Tiene {actual.tubos === 1 ? "1 tubo" : `${actual.tubos} tubos`}
                  {actual.estado ? ` · ${TEXTO[actual.estado]}` : ""}
                </p>
              </div>
              <button type="button" aria-label="Cerrar" onClick={() => setElegido(null)} className="flex size-11 shrink-0 items-center justify-center rounded-boton-s hover:bg-hover">
                <X aria-hidden className="size-6" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-x-5">
              <ButtonLink href={`/clientes/${actual.id}`} tamanio="M">
                Ver ficha
              </ButtonLink>
              {esDuenio && <SumarAlRecorrido clienteId={actual.id} />}
            </div>
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-3 compu:w-80">
        {esDuenio && (
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-secundario text-tinta-media">
            <span>● Sin alquiler</span>
            <span>■ Paga alquiler</span>
            <span>◆ Prueba por vencer</span>
          </p>
        )}
        <ul className="flex flex-col divide-y divide-divisor rounded-tarjeta border-[1.5px] border-borde bg-tarjeta" aria-label="Clientes con tubos">
          {clientes.map((c) => {
            const sinUbicacion = c.lat == null || c.lng == null;
            return (
              <li key={c.id}>
                {sinUbicacion ? (
                  <Link href={`/clientes/${c.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-hover">
                    <MapPinOff aria-hidden className="size-5 shrink-0 text-tinta-suave" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-cuerpo font-bold">{c.nombre}</span>
                      <span className="block text-secundario text-tinta-media">Sin ubicación · {c.tubos === 1 ? "1 tubo" : `${c.tubos} tubos`}</span>
                    </span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => setElegido(c.id)}
                    aria-pressed={elegido === c.id}
                    className={cn("flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-hover", elegido === c.id && "bg-hover")}
                  >
                    <span aria-hidden className="w-5 shrink-0 text-center">
                      {c.estado ? SIMBOLO[c.estado] : "●"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-cuerpo font-bold">{c.nombre}</span>
                      <span className="block text-secundario text-tinta-media">
                        {c.tubos === 1 ? "1 tubo" : `${c.tubos} tubos`}
                        {c.estado ? ` · ${TEXTO[c.estado]}` : ""}
                      </span>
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
