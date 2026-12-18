"use client";

import { useEffect, useRef } from "react";

const MS_LECTOR = 60;

/**
 * Lector de códigos USB o Bluetooth (y teclado físico): el lector "escribe" el código y manda Enter.
 * Junta las teclas mientras no haya un campo de texto con foco y, con Enter, entrega el código.
 */
export function useLectorTeclado(onCodigo: (codigo: string) => void, activo: boolean, { soloRapido = false }: { soloRapido?: boolean } = {}) {
  const buffer = useRef("");
  const ultima = useRef(0);
  const callback = useRef(onCodigo);
  useEffect(() => {
    callback.current = onCodigo;
  }, [onCodigo]);

  useEffect(() => {
    if (!activo) return;
    function tecla(e: KeyboardEvent) {
      const destino = e.target as HTMLElement | null;
      if (destino && (destino.tagName === "INPUT" || destino.tagName === "TEXTAREA" || destino.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // Solo el lector (teclas a menos de 60 ms): alguien escribiendo a mano no dispara nada.
      const ahora = e.timeStamp;
      if (soloRapido && ahora - ultima.current > MS_LECTOR) buffer.current = "";
      ultima.current = ahora;
      if (e.key === "Enter") {
        const codigo = buffer.current.trim();
        buffer.current = "";
        if (codigo.length >= 4) {
          e.preventDefault();
          callback.current(codigo);
        }
        return;
      }
      if (e.key === "Backspace") {
        buffer.current = buffer.current.slice(0, -1);
        return;
      }
      if (e.key.length === 1 && /[0-9a-z\-]/i.test(e.key)) buffer.current = (buffer.current + e.key).slice(-40);
    }
    window.addEventListener("keydown", tecla);
    return () => {
      window.removeEventListener("keydown", tecla);
      buffer.current = "";
    };
  }, [activo, soloRapido]);
}
