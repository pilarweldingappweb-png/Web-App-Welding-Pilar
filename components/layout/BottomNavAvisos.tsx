"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { BottomNav } from "@/components/ui/BottomNav";
import { supabaseNavegador } from "@/lib/supabase/navegador";

/**
 * Menú inferior con el contador de avisos (§8.4): el total visible para el rol.
 * Se vuelve a contar en cada cambio de pantalla, así coincide con lo que muestra Avisos (prueba 8.7).
 */
export function BottomNavAvisos() {
  const pathname = usePathname();
  const [avisos, setAvisos] = useState(0);
  const [empleado, setEmpleado] = useState(false);
  useEffect(() => {
    let vigente = true;
    void supabaseNavegador()
      .rpc("es_duenio")
      .then(({ data }) => {
        if (vigente) setEmpleado(data === false);
      });
    return () => {
      vigente = false;
    };
  }, []);
  useEffect(() => {
    let vigente = true;
    void supabaseNavegador()
      .from("v_avisos")
      .select("tipo", { count: "exact", head: true })
      .then(({ count }) => {
        if (vigente) setAvisos(count ?? 0);
      });
    return () => {
      vigente = false;
    };
  }, [pathname]);
  return <BottomNav avisos={avisos} pathnameFijo={pathname} empleado={empleado} />;
}
