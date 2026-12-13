"use client";

import { useEffect, useRef } from "react";

/**
 * Lector de códigos USB o Bluetooth (y teclado físico): el lector "escribe" el código y manda Enter.
 * Junta las teclas mientras no haya un campo de texto con foco y, con Enter, entrega el código.
 */
export function useLectorTeclado(onCodigo: (codigo: string) => void, activo: boolean) {
  const buffer = useRef("");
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
  }, [activo]);
}
