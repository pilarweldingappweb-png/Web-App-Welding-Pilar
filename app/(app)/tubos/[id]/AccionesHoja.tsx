"use client";

import { useState } from "react";
import { CalendarClock, Trash2 } from "lucide-react";
import { useMovimiento } from "@/components/features/movimientos/useMovimiento";
import { AlertRow } from "@/components/ui/AlertRow";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { mensajeDeError } from "@/lib/errores";
import { hoyAr } from "@/lib/fechas";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { useRefrescar } from "@/lib/use-refrescar";

type Props = { tubo: { id: string; codigo: string; phUltima: string | null; baja: boolean } };

/** Cambiar la fecha de la prueba (4.4) y dar de baja con motivo (2.18). Solo dueño. */
export function AccionesHoja({ tubo }: Props) {
  const { refrescar, refrescando } = useRefrescar();
  const [hecho, setHecho] = useState<"ph" | "baja" | null>(null);
  const ocupado = refrescando ? hecho : null;
  const { mostrar } = useToast();
  const { registrar, procesando } = useMovimiento();
  const [editarPh, setEditarPh] = useState(false);
  const [fecha, setFecha] = useState(tubo.phUltima ?? "");
  const [motivoPh, setMotivoPh] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [baja, setBaja] = useState(false);
  const [errorBaja, setErrorBaja] = useState<string | null>(null);

  async function guardarPh() {
    setError(null);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      setError("Poné la fecha de la última prueba.");
      return;
    }
    if (fecha > hoyAr()) {
      setError("La fecha de la prueba no puede ser futura.");
      return;
    }
    setGuardando(true);
    try {
      const { error: e } = await supabaseNavegador().rpc("actualizar_ph", { p_tubo: tubo.id, p_fecha: fecha, p_motivo: motivoPh || undefined });
      if (e) throw e;
      setEditarPh(false);
      setHecho("ph");
      mostrar("Listo: fecha de prueba actualizada");
      refrescar();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  }

  async function darDeBaja(motivo: string) {
    setErrorBaja(null);
    const r = await registrar({ tubo: tubo.id, tipo: "baja", notas: motivo }, true);
    setBaja(false);
    if (!r.ok) {
      setErrorBaja("mensaje" in r ? r.mensaje : r.detalle);
      return;
    }
    setHecho("baja");
    mostrar(`Listo: ${tubo.codigo} dado de baja`);
    refrescar();
  }

  return (
    <div className="flex flex-col gap-3">
      {errorBaja && (
        <div role="alert">
          <AlertRow tono="peligro" titulo={errorBaja} />
        </div>
      )}
      {/* En el celu, uno debajo del otro y del mismo ancho (QA 15/12). */}
      <div className="flex flex-col gap-3 compu:flex-row compu:flex-wrap">
        <Button variante="outline" tamanio="M" icono={<CalendarClock aria-hidden />} procesando={ocupado === "ph"} disabled={ocupado !== null} onClick={() => setEditarPh(true)}>
          Cambiar fecha de prueba
        </Button>
        {!tubo.baja && (
          <Button variante="outline" tamanio="M" className="text-peligro-texto!" icono={<Trash2 aria-hidden />} procesando={ocupado === "baja"} disabled={ocupado !== null} onClick={() => setBaja(true)}>
            Dar de baja
          </Button>
        )}
      </div>

      <BottomSheet abierto={editarPh} onCerrar={() => setEditarPh(false)} titulo="Fecha de la última prueba">
        <div className="flex flex-col gap-4">
          {error && (
            <div role="alert">
              <AlertRow tono="peligro" titulo={error} />
            </div>
          )}
          <Campo etiqueta="Fecha de la última prueba hidráulica" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} ayuda="Vence 5 años después." />
          <Campo etiqueta="Motivo del cambio (opcional)" value={motivoPh} onChange={(e) => setMotivoPh(e.target.value)} autoComplete="off" />
          <Button tamanio="L" ancho procesando={guardando} onClick={guardarPh}>
            Guardar fecha
          </Button>
        </div>
      </BottomSheet>

      <ConfirmDialog
        abierto={baja}
        titulo={`¿Das de baja el ${tubo.codigo}?`}
        mensaje="Deja de contar en tus tubos y queda en su historial. Escribí por qué (roto, perdido…)."
        textoConfirmar="Dar de baja"
        pedirMotivo
        procesando={procesando}
        onCancelar={() => setBaja(false)}
        onConfirmar={(m) => void darDeBaja(m)}
      />
    </div>
  );
}
