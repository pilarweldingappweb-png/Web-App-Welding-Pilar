"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useLectorTeclado } from "@/components/features/escaneo/useLectorTeclado";
import { destinoCodigo } from "@/components/ui/TopNav";

function hayVentanaAbierta(): boolean {
  return document.querySelector("dialog[open]") !== null;
}

/**
 * Compu (QA 18/12, F-01 y F-08): el lector USB abre el tubo desde cualquier pantalla sin hacer clic antes en el
 * buscador, y "/" o Ctrl+K llevan al buscador de arriba. Solo en las pantallas con menú: los flujos (Escanear,
 * Agregar tubos, tandas, camión) tienen su propio lector.
 */
export function LectorGlobal({ empleado }: { empleado: boolean }) {
  const router = useRouter();
  useLectorTeclado(
    (codigo) => {
      if (hayVentanaAbierta()) return;
      // El empleado no abre la hoja de vida: va a «¿Qué hacés con este tubo?» (21/12).
      router.push(destinoCodigo(codigo, empleado));
    },
    true,
    { soloRapido: true, tomarPrevias: true },
  );

  useEffect(() => {
    function atajo(e: KeyboardEvent) {
      const destino = e.target as HTMLElement | null;
      const enCampo = destino !== null && (destino.tagName === "INPUT" || destino.tagName === "TEXTAREA" || destino.tagName === "SELECT" || destino.isContentEditable);
      const ctrlK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k";
      const barra = e.key === "/" && !enCampo && !e.ctrlKey && !e.metaKey && !e.altKey;
      if (!ctrlK && !barra) return;
      if (hayVentanaAbierta()) return;
      const buscador = document.querySelector<HTMLInputElement>('header form[role="search"] input');
      if (!buscador || buscador.offsetParent === null) return;
      e.preventDefault();
      buscador.focus();
      buscador.select();
    }
    window.addEventListener("keydown", atajo);
    return () => window.removeEventListener("keydown", atajo);
  }, []);
  return null;
}
