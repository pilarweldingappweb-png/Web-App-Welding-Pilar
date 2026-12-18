"use client";

import { useState } from "react";
import { LocateFixed, MapPin } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { MapView } from "@/components/ui/MapView";
import { dentroDeArgentina, ubicacionDesdeDireccion } from "@/lib/direccion";
import { PILAR } from "@/lib/geo";
import { obtenerPosicion } from "@/lib/ubicacion";

export type Ubicacion = { lat: number; lng: number } | null;

// Un cliente quedó en Brasil por el GPS (18/12): fuera de Argentina no se guarda.
const FUERA = "Ese punto queda fuera de Argentina. Tocá el mapa donde está el cliente.";

/**
 * Pin del cliente en el mapa: se busca la dirección escrita, se toma la del celu ("Estoy en el cliente")
 * o se toca el mapa donde va. Sin ubicación el cliente no aparece en el Mapa ni en el Recorrido.
 */
export function UbicacionCliente({ direccion, valor, onCambio }: { direccion: string; valor: Ubicacion; onCambio: (u: Ubicacion) => void }) {
  const [buscando, setBuscando] = useState<"direccion" | "gps" | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  async function buscar() {
    setAviso(null);
    if (direccion.trim().length < 4) {
      setAviso("Escribí la dirección arriba y tocá de nuevo.");
      return;
    }
    setBuscando("direccion");
    const u = await ubicacionDesdeDireccion(direccion);
    setBuscando(null);
    if (u) onCambio(u);
    else setAviso("No encontramos esa dirección. Tocá el mapa donde está el cliente.");
  }

  async function aca() {
    setAviso(null);
    setBuscando("gps");
    const p = await obtenerPosicion();
    setBuscando(null);
    if (p && !dentroDeArgentina(p.lat, p.lng)) setAviso(FUERA);
    else if (p) onCambio({ lat: p.lat, lng: p.lng });
    else setAviso("No pudimos saber dónde estás. Tocá el mapa donde está el cliente.");
  }

  return (
    <fieldset className="flex min-w-0 flex-col gap-2.5">
      <legend className="mb-1.5 text-cuerpo font-bold">Ubicación en el mapa</legend>
      <div className="flex flex-wrap gap-2.5">
        <Button type="button" variante="outline" tamanio="M" className="flex-[1_1_13rem]" icono={<MapPin aria-hidden />} procesando={buscando === "direccion"} onClick={() => void buscar()}>
          Buscar la dirección
        </Button>
        <Button type="button" variante="outline" tamanio="M" className="flex-[1_1_13rem]" icono={<LocateFixed aria-hidden />} procesando={buscando === "gps"} onClick={() => void aca()}>
          Estoy en el cliente
        </Button>
      </div>
      <MapView
        centro={valor ?? PILAR}
        zoom={valor ? 16 : 12}
        puntos={valor ? [{ id: "cliente", lat: valor.lat, lng: valor.lng, forma: "neutro", etiqueta: "Ubicación del cliente" }] : []}
        seleccionado={valor ? "cliente" : null}
        onMapa={(u) => {
          if (!dentroDeArgentina(u.lat, u.lng)) return setAviso(FUERA);
          setAviso(null);
          onCambio(u);
        }}
        className="h-56 w-full overflow-hidden rounded-tarjeta border border-divisor bg-mapa"
      />
      <p role={aviso ? "alert" : undefined} className={aviso ? "text-secundario font-bold text-peligro-texto" : "text-secundario text-tinta-media"}>
        {aviso ?? (valor ? "Si el punto no está bien, tocá el mapa donde va." : "Todavía sin ubicación: buscá la dirección o tocá el mapa.")}
      </p>
      {valor && (
        <button type="button" onClick={() => onCambio(null)} className="min-h-12 self-start text-cuerpo font-bold underline decoration-2 underline-offset-4 hover:decoration-4 active:opacity-70">
          Sacar la ubicación
        </button>
      )}
    </fieldset>
  );
}
