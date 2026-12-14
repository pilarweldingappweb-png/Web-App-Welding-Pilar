"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { BottomNav } from "@/components/ui/BottomNav";
import { claveAviso, cuentaParaAtender } from "@/lib/avisos";
import { EVENTO_AVISOS_VISTOS, contarNuevos, leerVistos } from "@/lib/avisos-vistos";
import { supabaseNavegador } from "@/lib/supabase/navegador";

/**
 * Menú inferior con el contador de avisos: los nuevos desde la última vez que entraste a Avisos
 * (pedido de la dueña, QA 13/12; antes era el total, §8.4). Los parados de clientes que ya están en el
 * recorrido de hoy no suman. Se vuelve a contar en cada cambio de pantalla y al entrar a Avisos.
 */
export function BottomNavAvisos() {
  const pathname = usePathname();
  const [claves, setClaves] = useState<string[]>([]);
  const [vistos, setVistos] = useState<Set<string>>(() => new Set());
  const [empleado, setEmpleado] = useState(false);
  useEffect(() => {
    let vigente = true;
    void supabaseNavegador()
      .rpc("es_duenio")
      .then(({ data }) => {
        if (vigente) setEmpleado(data === false);
      });
    const alVer = () => setVistos(leerVistos());
    alVer();
    window.addEventListener(EVENTO_AVISOS_VISTOS, alVer);
    window.addEventListener("storage", alVer);
    return () => {
      vigente = false;
      window.removeEventListener(EVENTO_AVISOS_VISTOS, alVer);
      window.removeEventListener("storage", alVer);
    };
  }, []);
  useEffect(() => {
    let vigente = true;
    void supabaseNavegador()
      .from("v_avisos")
      .select("tipo, tubo_id, ref_id, cliente_id, fecha, en_recorrido")
      .then(({ data }) => {
        if (vigente) setClaves(cuentaParaAtender(data ?? []).map(claveAviso));
      });
    return () => {
      vigente = false;
    };
  }, [pathname]);
  // Estando en Avisos no hay nada "nuevo": lo estás viendo.
  const nuevos = pathname.startsWith("/avisos") ? 0 : contarNuevos(claves, vistos);
  return <BottomNav avisos={nuevos} pathnameFijo={pathname} empleado={empleado} />;
}
