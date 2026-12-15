"use client";

import { useSyncExternalStore } from "react";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";

const CLAVE = "wp-letra";

/**
 * Script que corre antes de pintar: aplica la letra grande guardada en el dispositivo
 * para que la pantalla no salte (§5.7). Va en el `<head>` del layout raíz.
 */
export const SCRIPT_LETRA = `try{if(localStorage.getItem("${CLAVE}")==="grande")document.documentElement.dataset.letra="grande"}catch(e){}`;

function suscribir(avisar: () => void) {
  const observador = new MutationObserver(avisar);
  observador.observe(document.documentElement, { attributes: true, attributeFilter: ["data-letra"] });
  return () => observador.disconnect();
}

const leer = () => document.documentElement.dataset.letra === "grande";
const leerEnServidor = () => false;

/** Botón "Aa" del encabezado del Inicio: activa o desactiva la escala 1,15 (§5.7). */
export function BotonLetraGrande({ className, claro = false }: { className?: string; claro?: boolean }) {
  const grande = useSyncExternalStore(suscribir, leer, leerEnServidor);
  const { mostrar } = useToast();

  function alternar() {
    const nueva = !grande;
    if (nueva) document.documentElement.dataset.letra = "grande";
    else delete document.documentElement.dataset.letra;
    try {
      localStorage.setItem(CLAVE, nueva ? "grande" : "normal");
    } catch {
      // Sin almacenamiento (modo privado): vale solo para esta visita.
    }
    mostrar(nueva ? "Letra grande activada" : "Letra normal");
  }

  return (
    <button
      type="button"
      onClick={alternar}
      aria-pressed={grande}
      aria-label="Letra grande"
      className={cn(
        "flex h-12 min-w-14 items-center justify-center rounded-boton-s border-2 px-3 font-extrabold",
        claro
          ? grande
            ? "border-blanco bg-blanco text-marca-oscuro"
            : "border-sobre-oscuro-suave bg-transparent text-blanco hover:bg-marca"
          : grande
            ? "border-marca-oscuro bg-marca-oscuro text-blanco"
            : "border-tinta bg-transparent text-tinta hover:bg-hover",
        className,
      )}
    >
      <span aria-hidden className="text-boton-s">
        A<span className="text-boton-l">A</span>
      </span>
    </button>
  );
}
