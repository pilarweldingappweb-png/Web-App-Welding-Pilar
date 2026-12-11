"use client";

import { useEffect, useRef } from "react";

/**
 * Next 16 conserva las pantallas al navegar (Activity) y vuelve a correr los efectos al mostrarlas.
 * Esto corre `reiniciar` cada vez que la pantalla se muestra o cambian `claves`.
 */
export function useAlMostrar(reiniciar: () => void, claves: readonly unknown[] = []) {
  const fn = useRef(reiniciar);
  useEffect(() => {
    fn.current = reiniciar;
  });
  useEffect(() => {
    fn.current();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, claves);
}
