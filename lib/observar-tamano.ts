/**
 * Avisa cuando cambia el tamaño de un elemento. Usa ResizeObserver y, en navegadores que no lo tienen
 * (iPhone con iOS viejo), cae al cambio de tamaño de la ventana (QA 15/12: el mapa fallaba con
 * "Can't find variable: ResizeObserver"). Devuelve la función para dejar de observar.
 */
export function observarTamano(el: Element, alCambiar: () => void): () => void {
  if (typeof ResizeObserver !== "undefined") {
    const o = new ResizeObserver(() => alCambiar());
    o.observe(el);
    return () => o.disconnect();
  }
  window.addEventListener("resize", alCambiar);
  window.addEventListener("orientationchange", alCambiar);
  return () => {
    window.removeEventListener("resize", alCambiar);
    window.removeEventListener("orientationchange", alCambiar);
  };
}
