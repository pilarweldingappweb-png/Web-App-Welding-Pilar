"use client";

import { useEffect, useRef } from "react";

const MS_LECTOR = 60;

/**
 * Lector de códigos USB o Bluetooth (y teclado físico): el lector "escribe" el código y manda Enter.
 * Junta las teclas mientras no haya un campo de texto con foco y, con Enter, entrega el código.
 */
/** Teclas que anotó el script en línea de `LectorGlobal` antes de que la pantalla terminara de cargar. */
export type TeclaPrevia = { k: string; t: number };
declare global {
  interface Window {
    __teclasPrevias?: TeclaPrevia[] | null;
  }
}

export function useLectorTeclado(
  onCodigo: (codigo: string) => void,
  activo: boolean,
  { soloRapido = false, tomarPrevias = false }: { soloRapido?: boolean; tomarPrevias?: boolean } = {},
) {
  const buffer = useRef("");
  const ultima = useRef(0);
  const callback = useRef(onCodigo);
  useEffect(() => {
    callback.current = onCodigo;
  }, [onCodigo]);

  useEffect(() => {
    if (!activo) return;
    /** Suma una tecla; devuelve true si con Enter se entregó un código. */
    function sumar(key: string, ahora: number): boolean {
      // Solo el lector (teclas a menos de 60 ms): alguien escribiendo a mano no dispara nada.
      if (soloRapido && ahora - ultima.current > MS_LECTOR) buffer.current = "";
      ultima.current = ahora;
      if (key === "Enter") {
        const codigo = buffer.current.trim();
        buffer.current = "";
        if (codigo.length >= 4) {
          callback.current(codigo);
          return true;
        }
        return false;
      }
      if (key === "Backspace") {
        buffer.current = buffer.current.slice(0, -1);
        return false;
      }
      if (key.length === 1 && /[0-9a-z\-]/i.test(key)) buffer.current = (buffer.current + key).slice(-40);
      return false;
    }
    // Lo que el lector escribió mientras la pantalla cargaba (auditoría 20/12, A-01): se toma una sola vez.
    if (tomarPrevias && Array.isArray(window.__teclasPrevias)) {
      const previas = window.__teclasPrevias;
      window.__teclasPrevias = null;
      for (const p of previas) if (sumar(p.k, p.t)) break;
    }
    function tecla(e: KeyboardEvent) {
      const destino = e.target as HTMLElement | null;
      if (destino && (destino.tagName === "INPUT" || destino.tagName === "TEXTAREA" || destino.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (sumar(e.key, e.timeStamp)) e.preventDefault();
    }
    window.addEventListener("keydown", tecla);
    return () => {
      window.removeEventListener("keydown", tecla);
      buffer.current = "";
    };
  }, [activo, soloRapido, tomarPrevias]);
}
