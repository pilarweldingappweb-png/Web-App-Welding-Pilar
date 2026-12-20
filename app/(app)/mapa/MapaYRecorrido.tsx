"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { EVENTO_AGREGAR, Recorrido, tomarAgregarPendiente } from "../recorrido/Recorrido";
import { Mapa } from "./Mapa";

export type VistaMapa = "recorrido" | "clientes";

/**
 * Mapa y recorrido en una sola pantalla (Ivana, 19/12): antes eran dos y había que ir y venir para ver cómo quedaba
 * el recorrido después de sumar un cliente. La pestaña se recuerda en la dirección (`?ver=`) sin recargar.
 */
export function MapaYRecorrido({
  inicial,
  recorrido,
  mapa,
}: {
  inicial: VistaMapa;
  recorrido: Omit<ComponentProps<typeof Recorrido>, "abrirAgregar">;
  mapa: ComponentProps<typeof Mapa>;
}) {
  const [ver, setVer] = useState<VistaMapa>(inicial);
  const [abrirAgregar, setAbrirAgregar] = useState(false);

  function cambiar(v: VistaMapa, agregar = false) {
    setVer(v);
    setAbrirAgregar(agregar);
    window.history.replaceState(window.history.state, "", `/mapa?ver=${v}`);
  }

  // "Agregar parada" (encabezado) con la pestaña de clientes abierta: pasa al recorrido y abre la ventana ahí.
  useEffect(() => {
    if (ver !== "clientes") return;
    const abrir = () => {
      tomarAgregarPendiente();
      setVer("recorrido");
      setAbrirAgregar(true);
      window.history.replaceState(window.history.state, "", "/mapa?ver=recorrido");
    };
    if (tomarAgregarPendiente()) queueMicrotask(abrir);
    window.addEventListener(EVENTO_AGREGAR, abrir);
    return () => window.removeEventListener(EVENTO_AGREGAR, abrir);
  }, [ver]);

  const pendientes = recorrido.paradas.filter((p) => !p.hecha).length;
  return (
    <>
      <SegmentedTabs
        etiqueta="Qué ver"
        opciones={[
          { valor: "recorrido", texto: pendientes ? `Recorrido de hoy · ${pendientes}` : "Recorrido de hoy" },
          { valor: "clientes", texto: `Clientes con tubos · ${mapa.clientes.length}` },
        ]}
        valor={ver}
        onCambio={(v) => cambiar(v)}
        className="compu:max-w-[40rem]"
      />
      {ver === "recorrido" ? <Recorrido {...recorrido} abrirAgregar={abrirAgregar} /> : <Mapa {...mapa} />}
    </>
  );
}
