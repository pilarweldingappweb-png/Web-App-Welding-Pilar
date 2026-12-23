"use client";

import { useState } from "react";
import { CampoCapacidad } from "@/app/(flujo)/tubos/CampoCapacidad";
import { CalendarClock, Gauge, Trash2, UserRound } from "lucide-react";
import { useMovimiento } from "@/components/features/movimientos/useMovimiento";
import { AlertRow } from "@/components/ui/AlertRow";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, claseOpcion } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { ElegirDeLista, type OpcionCliente } from "@/components/ui/ElegirDeLista";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { mensajeDeError } from "@/lib/errores";
import { errorDeCapacidad, numeroDeCapacidad, textoCapacidad, unidadDeGas } from "@/lib/esquemas-tubo";
import { hoyAr } from "@/lib/fechas";
import { MOTIVO_VACIO } from "@/lib/hoja-de-vida";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { useRefrescar } from "@/lib/use-refrescar";

type Props = { tubo: { id: string; codigo: string; gas: string; capacidad: string | null; phUltima: string | null; baja: boolean; duenio: OpcionCliente | null }; clientes: OpcionCliente[] };

/** Cambiar cuántos m³ tiene (Ivana, 23/12), la fecha de la prueba (4.4), de quién es el tubo (23/12) y dar de baja, con motivo opcional (23/12). Solo dueño. */
export function AccionesHoja({ tubo, clientes }: Props) {
  const { refrescar, refrescando } = useRefrescar();
  const [hecho, setHecho] = useState<"capacidad" | "ph" | "baja" | "duenio" | null>(null);
  const [editarDuenio, setEditarDuenio] = useState(false);
  const [deCliente, setDeCliente] = useState(tubo.duenio !== null);
  const [clienteElegido, setClienteElegido] = useState<string | null>(tubo.duenio?.id ?? null);
  const [errorDuenio, setErrorDuenio] = useState<string | null>(null);
  const ocupado = refrescando ? hecho : null;
  const { mostrar } = useToast();
  const { registrar, procesando } = useMovimiento();
  const [editarPh, setEditarPh] = useState(false);
  const [fecha, setFecha] = useState(tubo.phUltima ?? "");
  const [motivoPh, setMotivoPh] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editarCapacidad, setEditarCapacidad] = useState(false);
  const [capacidad, setCapacidad] = useState("");
  const [noSabe, setNoSabe] = useState(false);
  const [errorCapacidad, setErrorCapacidad] = useState<string | undefined>();
  const unidad = unidadDeGas(tubo.gas);
  const [baja, setBaja] = useState(false);
  const [errorBaja, setErrorBaja] = useState<string | null>(null);

  async function guardarCapacidad() {
    const falta = errorDeCapacidad(capacidad, noSabe, unidad);
    setErrorCapacidad(falta);
    if (falta) return;
    setGuardando(true);
    try {
      // La base deja escribir solo al dueño y anota el cambio en la auditoría.
      const { data, error: e } = await supabaseNavegador().from("tubos").update({ capacidad: textoCapacidad(capacidad, unidad) ?? null }).eq("id", tubo.id).select("id");
      if (e) throw e;
      if (data.length === 0) throw new Error("sin_permiso");
      setEditarCapacidad(false);
      setHecho("capacidad");
      mostrar(`Listo: ${tubo.codigo} actualizado`);
      refrescar();
    } catch (e) {
      setErrorCapacidad(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  }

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

  async function guardarDuenio() {
    setErrorDuenio(null);
    if (deCliente && !clienteElegido) {
      setErrorDuenio("Elegí de qué cliente es.");
      return;
    }
    setGuardando(true);
    try {
      const { error: e } = await supabaseNavegador().rpc("cambiar_propietario", { p_tubo: tubo.id, p_cliente: deCliente && clienteElegido ? clienteElegido : undefined });
      if (e) throw e;
      setEditarDuenio(false);
      setHecho("duenio");
      mostrar("Listo: quedó guardado de quién es");
      refrescar();
    } catch (e) {
      setErrorDuenio(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  }

  async function darDeBaja(motivo: string) {
    setErrorBaja(null);
    const r = await registrar({ tubo: tubo.id, tipo: "baja", notas: motivo || MOTIVO_VACIO }, true);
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
        <Button
          variante="outline"
          tamanio="M"
          icono={<Gauge aria-hidden />}
          procesando={ocupado === "capacidad"}
          disabled={ocupado !== null}
          onClick={() => {
            setCapacidad(numeroDeCapacidad(tubo.capacidad));
            setNoSabe(false);
            setErrorCapacidad(undefined);
            setEditarCapacidad(true);
          }}
        >
          {tubo.capacidad ? `Cambiar cuántos ${unidad} tiene` : `Poner cuántos ${unidad} tiene`}
        </Button>
        <Button variante="outline" tamanio="M" icono={<CalendarClock aria-hidden />} procesando={ocupado === "ph"} disabled={ocupado !== null} onClick={() => setEditarPh(true)}>
          Cambiar fecha de prueba
        </Button>
        <Button
          variante="outline"
          tamanio="M"
          icono={<UserRound aria-hidden />}
          procesando={ocupado === "duenio"}
          disabled={ocupado !== null}
          onClick={() => {
            setDeCliente(tubo.duenio !== null);
            setClienteElegido(tubo.duenio?.id ?? null);
            setErrorDuenio(null);
            setEditarDuenio(true);
          }}
        >
          Cambiar de quién es
        </Button>
        {!tubo.baja && (
          <Button variante="outline" tamanio="M" className="text-peligro-texto!" icono={<Trash2 aria-hidden />} procesando={ocupado === "baja"} disabled={ocupado !== null} onClick={() => setBaja(true)}>
            Dar de baja
          </Button>
        )}
      </div>

      <BottomSheet abierto={editarCapacidad} onCerrar={() => setEditarCapacidad(false)} titulo={`Medida de ${tubo.codigo}`}>
        <div className="flex flex-col gap-4">
          <CampoCapacidad
            unidad={unidad}
            valor={capacidad}
            noSabe={noSabe}
            error={errorCapacidad}
            onCambiar={(v, ns) => {
              setCapacidad(v);
              setNoSabe(ns);
              setErrorCapacidad(undefined);
            }}
          />
          <p className="text-cuerpo text-tinta-media">Cambia solo este tubo.</p>
          <Button tamanio="L" ancho procesando={guardando} onClick={() => void guardarCapacidad()}>
            Guardar
          </Button>
        </div>
      </BottomSheet>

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

      <BottomSheet abierto={editarDuenio} onCerrar={() => setEditarDuenio(false)} titulo="¿De quién es este tubo?">
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2.5" role="group" aria-label="De quién es">
            <button type="button" aria-pressed={!deCliente} onClick={() => setDeCliente(false)} className={claseOpcion(!deCliente)}>
              Nuestro
            </button>
            <button type="button" aria-pressed={deCliente} onClick={() => setDeCliente(true)} className={claseOpcion(deCliente)}>
              De un cliente
            </button>
          </div>
          {deCliente && <ElegirDeLista clientes={clientes} elegido={clienteElegido} onElegir={setClienteElegido} />}
          <p className="text-cuerpo text-tinta-media">Los tubos de clientes no pagan alquiler.</p>
          {errorDuenio && (
            <div role="alert">
              <AlertRow tono="peligro" titulo={errorDuenio} />
            </div>
          )}
          <Button tamanio="L" ancho procesando={guardando} onClick={() => void guardarDuenio()}>
            Guardar
          </Button>
        </div>
      </BottomSheet>

      <ConfirmDialog
        abierto={baja}
        titulo={`¿Das de baja el ${tubo.codigo}?`}
        mensaje="Deja de contar en tus tubos. No se puede deshacer."
        textoConfirmar="Dar de baja"
        pedirMotivo="opcional"
        procesando={procesando}
        onCancelar={() => setBaja(false)}
        onConfirmar={(m) => void darDeBaja(m)}
      />
    </div>
  );
}
