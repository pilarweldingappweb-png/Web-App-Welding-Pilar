"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { BottomNav } from "@/components/ui/BottomNav";
import { claveAviso, cuentaParaAtender } from "@/lib/avisos";
import { EVENTO_AVISOS_VISTOS, contarNuevos, leerVistos } from "@/lib/avisos-vistos";
import { supabaseNavegador } from "@/lib/supabase/navegador";

/**
 * Menú inferior con el contador de avisos: los nuevos desde la última vez que entraste a Avisos, para este
 * usuario (tabla `avisos_vistos`; QA 13/12). Los parados de clientes que ya están en el recorrido de hoy no
 * suman. Arranca con la copia de este celu para no esperar, y cuando llega la base manda la base.
 */
export function BottomNavAvisos() {
  const pathname = usePathname();
  const [claves, setClaves] = useState<string[]>([]);
  // Arranca con la copia de este celu (en el servidor no hay: vacío).
  const [vistos, setVistos] = useState<Set<string>>(() => (typeof window === "undefined" ? new Set() : leerVistos()));
  const [empleado, setEmpleado] = useState(false);
  // Cambia cada vez que Avisos marca algo como visto: se vuelve a leer la base.
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let vigente = true;
    void supabaseNavegador()
      .rpc("es_duenio")
      .then(({ data }) => {
        if (vigente) setEmpleado(data === false);
      });
    const alVer = () => {
      setVistos(leerVistos());
      setVersion((v) => v + 1);
    };
    window.addEventListener(EVENTO_AVISOS_VISTOS, alVer);
    return () => {
      vigente = false;
      window.removeEventListener(EVENTO_AVISOS_VISTOS, alVer);
    };
  }, []);

  useEffect(() => {
    let vigente = true;
    const sb = supabaseNavegador();
    void (async () => {
      const [{ data: avisos }, { data: enBase, error }] = await Promise.all([
        sb.from("v_avisos").select("tipo, tubo_id, ref_id, cliente_id, fecha, en_recorrido"),
        sb.from("avisos_vistos").select("aviso_clave"),
      ]);
      if (!vigente) return;
      const activas = cuentaParaAtender(avisos ?? []).map(claveAviso);
      setClaves(activas);
      if (!error) {
        // Manda la base: la copia de este celu se rehace con lo que dice la base.
        const vistosBase = new Set((enBase ?? []).map((v) => v.aviso_clave));
        setVistos(vistosBase);
        try {
          window.localStorage.setItem("avisos-vistos", JSON.stringify(activas.filter((c) => vistosBase.has(c))));
        } catch {
          // Sin copia local: no pasa nada.
        }
      }
    })();
    return () => {
      vigente = false;
    };
  }, [pathname, version]);

  // Estando en Avisos no hay nada "nuevo": lo estás viendo.
  const nuevos = pathname.startsWith("/avisos") ? 0 : contarNuevos(claves, vistos);
  return <BottomNav avisos={nuevos} pathnameFijo={pathname} empleado={empleado} />;
}
