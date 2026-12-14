"use client";

import { useEffect } from "react";
import { crearLector } from "@/lib/escaneo";

/**
 * Prepara el lector de códigos de a poco mientras se usa el resto de la app, así al abrir "Escanear" ya
 * está listo (QA 14/12: en el iPhone tardaba unos segundos y parecía que la cámara no leía). En los celus
 * con lector nativo no descarga nada; en el iPhone baja el .wasm una vez (después queda guardado).
 */
export function PrecargarLector() {
  useEffect(() => {
    const t = window.setTimeout(() => {
      crearLector().catch(() => undefined); // si falla, se reintenta al abrir el escáner
    }, 2500);
    return () => window.clearTimeout(t);
  }, []);
  return null;
}
