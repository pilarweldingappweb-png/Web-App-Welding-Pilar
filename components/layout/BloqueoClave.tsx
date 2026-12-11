"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CLAVE_ACTIVIDAD, COOKIE_DESBLOQUEO, MARCA_APERTURA, venceBloqueo } from "@/lib/clave";

const CADA_CUANTO_MS = 30_000;
const GUARDAR_ACTIVIDAD_MS = 15_000;

function ultimaActividad(): number | null {
  const n = Number(localStorage.getItem(CLAVE_ACTIVIDAD));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Vuelve a pedir la clave (§8.6) al abrir la app y después de 10 minutos sin usarla,
 * esté en primer plano o en segundo plano.
 */
export function BloqueoClave() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    function bloquear() {
      document.cookie = `${COOKIE_DESBLOQUEO}=; Path=/; Max-Age=0; SameSite=Lax`;
      sessionStorage.removeItem(MARCA_APERTURA);
      const volver = window.location.pathname + window.location.search;
      router.replace(volver === "/" ? "/clave" : `/clave?volver=${encodeURIComponent(volver)}`);
    }

    function revisar() {
      if (!sessionStorage.getItem(MARCA_APERTURA) || venceBloqueo(ultimaActividad(), Date.now())) {
        bloquear();
        return true;
      }
      return false;
    }

    if (revisar()) return;

    let ultimoGuardado = 0;
    function actividad() {
      const ahora = Date.now();
      if (ahora - ultimoGuardado < GUARDAR_ACTIVIDAD_MS) return;
      // Si ya pasó el plazo, el primer toque no cuenta como actividad: bloquea.
      if (revisar()) return;
      ultimoGuardado = ahora;
      localStorage.setItem(CLAVE_ACTIVIDAD, String(ahora));
    }

    function alVolver() {
      if (document.visibilityState === "visible") revisar();
    }

    const intervalo = window.setInterval(revisar, CADA_CUANTO_MS);
    const eventos = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    for (const e of eventos) window.addEventListener(e, actividad, { passive: true });
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      window.clearInterval(intervalo);
      for (const e of eventos) window.removeEventListener(e, actividad);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [router, pathname]);

  return null;
}
