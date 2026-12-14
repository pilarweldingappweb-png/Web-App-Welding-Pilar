"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { EscaneoSerie, type RespuestaSerie } from "@/components/features/escaneo/EscaneoSerie";
import { useAlMostrar } from "@/components/features/escaneo/useAlMostrar";
import { registrarPorCodigo } from "@/components/features/movimientos/registrarPorCodigo";

/** Cargar llenos al camión escaneando uno atrás de otro (prueba 4.11). */
export function CargarCamion() {
  const router = useRouter();
  const [cargados, setCargados] = useState<string[]>([]);
  useAlMostrar(() => setCargados([]));

  const onCodigo = useCallback(async function cargar(codigo: string, confirmado = false): Promise<RespuestaSerie> {
    const r = await registrarPorCodigo(codigo, "carga_camion", { confirmado });
    if (!r.ok) {
      return {
        tono: r.codigo === "sin_conexion" ? "peligro" : "alerta",
        titulo: r.tubo ? r.tubo.codigo : codigo,
        bajada: r.mensaje,
        // Prueba por vencer: se puede cargar igual, confirmándolo.
        confirmar: r.codigo === "requiere_confirmacion" ? { texto: "Cargarlo igual", hacer: () => cargar(codigo, true) } : undefined,
      };
    }
    setCargados((c) => (c.includes(r.tubo.id) ? c : [...c, r.tubo.id]));
    return { tono: "ok", titulo: `${r.tubo.codigo} arriba`, bajada: r.tubo.gas };
  }, []);

  const n = cargados.length;
  return (
    <EscaneoSerie
      titulo="Escaneá cada tubo lleno que subís al camión"
      avance={n === 0 ? "Todavía ninguno" : n === 1 ? "1 cargado" : `${n} cargados`}
      onCodigo={onCodigo}
      textoTerminar="Listo, terminé de cargar"
      onTerminar={() => {
        router.push("/camion");
        router.refresh();
      }}
      onCerrar={() => router.push("/camion")}
    />
  );
}
