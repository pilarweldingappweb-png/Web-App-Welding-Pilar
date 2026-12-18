"use client";

import { usePathname } from "next/navigation";
import { BottomNav } from "@/components/ui/BottomNav";
import { useAvisosNuevos } from "./useAvisosNuevos";

/** Menú inferior con el contador de avisos nuevos (ver `useAvisosNuevos`). */
export function BottomNavAvisos() {
  const pathname = usePathname();
  const { nuevos, empleado } = useAvisosNuevos(pathname);
  return <BottomNav avisos={nuevos} pathnameFijo={pathname} empleado={empleado} />;
}
