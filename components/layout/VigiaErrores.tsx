"use client";

import { useEffect } from "react";
import { reportarError } from "@/lib/registro-errores";
import { esVersionVieja, recargarPorVersion } from "@/lib/version-vieja";

/** Guarda en `errores_app` los errores que no agarra ningún boundary (window.onerror y promesas sin catch). */
export function VigiaErrores() {
  useEffect(() => {
    // Un archivo de la app que ya no existe (se publicó otra versión): se recarga sola una vez.
    const siEsVieja = (e: unknown) => {
      if (esVersionVieja(e) && /chunk|module|import/i.test(String(e instanceof Error ? e.message : e))) recargarPorVersion();
    };
    const alError = (e: ErrorEvent) => {
      reportarError(e.error ?? e.message, "window.onerror");
      siEsVieja(e.error ?? e.message);
    };
    const alRechazo = (e: PromiseRejectionEvent) => {
      reportarError(e.reason, "unhandledrejection");
      siEsVieja(e.reason);
    };
    window.addEventListener("error", alError);
    window.addEventListener("unhandledrejection", alRechazo);
    return () => {
      window.removeEventListener("error", alError);
      window.removeEventListener("unhandledrejection", alRechazo);
    };
  }, []);
  return null;
}
