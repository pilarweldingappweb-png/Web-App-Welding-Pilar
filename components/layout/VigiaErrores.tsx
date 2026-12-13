"use client";

import { useEffect } from "react";
import { reportarError } from "@/lib/registro-errores";

/** Guarda en `errores_app` los errores que no agarra ningún boundary (window.onerror y promesas sin catch). */
export function VigiaErrores() {
  useEffect(() => {
    const alError = (e: ErrorEvent) => reportarError(e.error ?? e.message, "window.onerror");
    const alRechazo = (e: PromiseRejectionEvent) => reportarError(e.reason, "unhandledrejection");
    window.addEventListener("error", alError);
    window.addEventListener("unhandledrejection", alRechazo);
    return () => {
      window.removeEventListener("error", alError);
      window.removeEventListener("unhandledrejection", alRechazo);
    };
  }, []);
  return null;
}
