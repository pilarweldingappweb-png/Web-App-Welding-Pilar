"use client";

import { usePathname } from "next/navigation";
import { BottomNav } from "@/components/ui/BottomNav";
import { useAvisosNuevos } from "./useAvisosNuevos";

/** Menú inferior con el contador de avisos nuevos (ver `useAvisosNuevos`). El rol llega del servidor. */
export function BottomNavAvisos({ empleado }: { empleado: boolean }) {
  const pathname = usePathname();
  const { nuevos } = useAvisosNuevos(pathname);
  return <BottomNav avisos={nuevos} pathnameFijo={pathname} empleado={empleado} />;
}
