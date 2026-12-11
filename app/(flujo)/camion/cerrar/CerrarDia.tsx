"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, CircleAlert } from "lucide-react";
import { EscaneoSerie, type RespuestaSerie } from "@/components/features/escaneo/EscaneoSerie";
import { useAlMostrar } from "@/components/features/escaneo/useAlMostrar";
import { registrarPorCodigo } from "@/components/features/movimientos/registrarPorCodigo";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { CierreJornada, TuboArriba } from "@/lib/camion";
import { esquemaCierre } from "@/lib/camion";
import { mensajeDeError } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";

/**
 * Cierre del día (§9.14, pruebas 4.13 y 4.14): se escanea lo que se baja, se compara contra
 * lo que figura arriba y lo que no bajó queda anotado como faltante.
 */
export function CerrarDia({ esperados }: { esperados: TuboArriba[] }) {
  const router = useRouter();
  const [bajados, setBajados] = useState<string[]>([]);
  const [confirmar, setConfirmar] = useState(false);
  const [cerrando, setCerrando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<CierreJornada | null>(null);
  useAlMostrar(() => {
    setBajados([]);
    setResultado(null);
    setError(null);
    setConfirmar(false);
  }, [esperados]);
  const pendientes = esperados.filter((t) => !bajados.includes(t.tubo_id));

  const onCodigo = useCallback(
    async (codigo: string): Promise<RespuestaSerie> => {
      const r = await registrarPorCodigo(codigo, "descarga_camion", {
        filtro: (t) => (esperados.some((e) => e.tubo_id === t.id) ? null : "Este tubo no figura en tu camión."),
      });
      if (!r.ok) {
        // Ya lo había bajado (lectura repetida): no es un error.
        if (r.tubo && bajados.includes(r.tubo.id)) return { tono: "ok", titulo: `${r.tubo.codigo} ya estaba bajado` };
        return { tono: r.codigo === "sin_conexion" ? "peligro" : "alerta", titulo: r.tubo ? r.tubo.codigo : codigo, bajada: r.mensaje };
      }
      setBajados((b) => (b.includes(r.tubo.id) ? b : [...b, r.tubo.id]));
      return { tono: "ok", titulo: `${r.tubo.codigo} en el galpón`, bajada: r.estado === "galpon_vacio" ? "Vacío" : "Lleno" };
    },
    [esperados, bajados],
  );

  async function cerrar() {
    setConfirmar(false);
    setCerrando(true);
    setError(null);
    try {
      const { data, error: e } = await supabaseNavegador().rpc("cerrar_jornada");
      if (e) throw e;
      setResultado(esquemaCierre.parse(data));
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setCerrando(false);
    }
  }

  if (resultado) {
    const faltan = resultado.faltantes;
    return (
      <div className="flex flex-col gap-5">
        {faltan.length === 0 ? (
          <div className="superficie-oscura flex flex-col gap-3 rounded-tarjeta bg-ok p-5 text-blanco">
            <CircleCheck aria-hidden className="size-12" />
            <h1 className="text-display">No falta nada.</h1>
            <p className="text-cuerpo-l">Todo lo que bajaste volvió al galpón. Día cerrado.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <h1 className="text-display">{faltan.length === 1 ? "Falta 1 tubo" : `Faltan ${faltan.length} tubos`}</h1>
            {faltan.map((t) => (
              <AlertRow
                key={t.tubo_id}
                tono="peligro"
                icono={<CircleAlert />}
                titulo={t.codigo}
                bajada={`${t.gas} · ${t.lleno ? "lleno" : "vacío"}. Sigue figurando en el camión.`}
              />
            ))}
            <p className="text-cuerpo">Quedó anotado en Avisos. Cuando aparezca, escanealo y bajalo.</p>
          </div>
        )}
        <Button
          tamanio="L"
          ancho
          onClick={() => {
            router.push("/camion");
            router.refresh();
          }}
        >
          Volver a Tu camión
        </Button>
      </div>
    );
  }

  return (
    <>
      <EscaneoSerie
        titulo="Escaneá cada tubo que bajás del camión"
        avance={`Bajaste ${bajados.length} de ${esperados.length}`}
        onCodigo={onCodigo}
        textoTerminar={cerrando ? "Cerrando…" : "Terminar y cerrar el día"}
        onTerminar={() => (pendientes.length > 0 ? setConfirmar(true) : void cerrar())}
        onCerrar={() => router.push("/camion")}
      >
        {error && <AlertRow tono="peligro" titulo={error} />}
        {pendientes.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <p className="text-secundario font-bold text-tinta-media">Falta bajar</p>
            <ul className="flex flex-wrap gap-2">
              {pendientes.map((t) => (
                <li key={t.tubo_id} className="codigo rounded-full bg-hover px-3 py-1 text-secundario font-bold">
                  {t.codigo}
                </li>
              ))}
            </ul>
          </div>
        )}
      </EscaneoSerie>
      <ConfirmDialog
        abierto={confirmar}
        titulo={pendientes.length === 1 ? "Falta bajar 1 tubo" : `Faltan bajar ${pendientes.length} tubos`}
        mensaje={`${pendientes.map((t) => t.codigo).join(", ")}. Si cerrás igual, queda anotado como faltante en Avisos.`}
        textoConfirmar="Cerrar igual"
        onCancelar={() => setConfirmar(false)}
        onConfirmar={() => void cerrar()}
      />
    </>
  );
}
