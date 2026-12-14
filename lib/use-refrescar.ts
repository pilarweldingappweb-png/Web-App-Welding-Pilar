"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * Recarga los datos de la pantalla y avisa mientras tanto. Con `router.refresh()` solo, el botón
 * se habilitaba antes de que llegara lo nuevo y bajo carga se veía unos segundos la tarjeta vieja
 * (por ejemplo "Salió la tanda" otra vez): se podía tocar dos veces (QA 14/12).
 */
export function useRefrescar() {
  const router = useRouter();
  const [refrescando, empezar] = useTransition();
  return { refrescar: () => empezar(() => router.refresh()), refrescando };
}
