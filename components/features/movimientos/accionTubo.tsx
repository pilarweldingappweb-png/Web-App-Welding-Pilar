"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownToLine, RefreshCw, ShieldCheck, Truck, Undo2, Upload } from "lucide-react";
import { useMovimiento, type TipoMovimiento } from "@/components/features/movimientos/useMovimiento";
import { useToast } from "@/components/ui/Toast";
import { mensajeDeError } from "@/lib/errores";
import { accionesPosibles, type AccionTubo, type EstadoTubo } from "@/lib/estados";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { obtenerPosicion } from "@/lib/ubicacion";

/**
 * Lo que comparten «¿Qué hacés con este tubo?» y la tarjeta del escáner (benchmarking UX, 1.1): qué acciones
 * corresponden, cuál va primero y cómo se registra. Las reglas son las de siempre (§8.1, §8.7).
 */

/** Las acciones de la base más "Lo retiro lleno" (un retiro en el que el tubo vuelve lleno). */
export type Eleccion = AccionTubo | "retiro_lleno";

export type Opcion = { titulo: string; bajada?: string; icono: ReactNode; tono: string };

export function opcionTubo(accion: Eleccion, estado: EstadoTubo, destino: string | null): Opcion {
  switch (accion) {
    case "retiro_lleno":
      return { titulo: "Lo retiro lleno", bajada: "El cliente lo devuelve sin usar", icono: <Undo2 />, tono: "bg-ok-bg text-ok" };
    case "entrega":
      return {
        // Si ya está en un cliente, entregarlo es pasarlo a otro.
        titulo: destino ? `Lo dejo en ${destino}` : estado === "cliente" ? "Pasarlo a otro cliente" : "Lo dejo en un cliente",
        bajada: estado === "galpon_lleno" || estado === "camion" ? "Lo más común para un tubo lleno" : undefined,
        icono: <Truck />,
        tono: "bg-info-bg text-info",
      };
    case "retiro":
      return { titulo: "Lo retiro vacío", icono: <Undo2 />, tono: "bg-retiro-bg text-retiro" };
    case "envio_recarga":
      return { titulo: "Lo llevo a recargar", icono: <RefreshCw />, tono: "bg-info-bg text-info" };
    case "vuelta_recarga":
      return { titulo: "Volvió de recargar", bajada: "Queda lleno en el galpón", icono: <ArrowDownToLine />, tono: "bg-ok-bg text-ok" };
    case "envio_prueba":
      return { titulo: "Lo mando a prueba hidráulica", icono: <ShieldCheck />, tono: "bg-alerta-bg text-alerta-texto" };
    case "carga_camion":
      return { titulo: "Cargar al camión", icono: <Upload />, tono: "bg-hover text-tinta-media" };
    case "descarga_camion":
      return { titulo: "Lo bajo del camión", icono: <ArrowDownToLine />, tono: "bg-hover text-tinta-media" };
  }
}

export const AVISO_LISTO: Partial<Record<TipoMovimiento, string>> = {
  envio_recarga: "salió a recargar",
  vuelta_recarga: "volvió lleno al galpón",
  envio_prueba: "salió a prueba hidráulica",
  carga_camion: "quedó arriba del camión",
  descarga_camion: "quedó en el galpón",
};

export type Prueba = { dias: number | null; aviso: number; entrega: number };

/** Acciones en orden: la primera es la sugerida (la naranja). Igual que siempre en «¿Qué hacés con este tubo?». */
export function ordenarAcciones(o: { estado: EstadoTubo; esDuenio: boolean; enVisita: boolean; phVencida: boolean; prueba?: Prueba }) {
  const posibles = accionesPosibles(o.estado, o.esDuenio).filter((a) => !o.enVisita || a === "entrega" || a === "retiro");
  const diasPh = o.prueba?.dias ?? null;
  const porVencer = !o.phVencida && diasPh !== null && diasPh <= (o.prueba?.aviso ?? 60);
  // Vence dentro del plazo para dejar de entregar: se le vencería en el cliente. Entregar queda segunda.
  const vencePronto = porVencer && diasPh < (o.prueba?.entrega ?? 30);
  // Con la prueba vencida no se ofrece entregar (§8.1); la base lo bloquea igual. Lo primero es mandarlo a prueba.
  const ordenadas: AccionTubo[] = o.phVencida
    ? [...posibles.filter((a) => a === "envio_prueba"), ...posibles.filter((a) => a !== "entrega" && a !== "envio_prueba")]
    : vencePronto
      ? [...posibles.filter((a) => a === "envio_prueba"), ...posibles.filter((a) => a !== "envio_prueba")]
      : posibles;
  // El empleado no carga al camión un tubo con la prueba vencida: no lo puede entregar (21/12).
  const delRol = !o.esDuenio && o.phVencida ? ordenadas.filter((a) => a !== "carga_camion") : ordenadas;
  // "Lo retiro lleno" va justo después de "Lo retiro vacío".
  const acciones: Eleccion[] = delRol.flatMap((a): Eleccion[] => (a === "retiro" ? ["retiro", "retiro_lleno"] : [a]));
  return { posibles, acciones, porVencer, vencePronto, diasPh };
}

type Contexto = {
  tubo: { id: string; codigo: string };
  visita: { id: string; clienteId: string } | null;
  cliente: { id: string } | null;
  /**
   * Al terminar bien. Por defecto: con visita, a la visita; sin visita, aviso y de vuelta al escáner.
   * El modo visita del escáner se queda en la cámara.
   */
  alTerminar?: (r: { visita: string | null; accion: AccionTubo }) => void;
};

/** Registrar la acción elegida (§8.7): elegir cliente, abrir la visita, pedir confirmación si la base la pide. */
export function useAccionTubo({ tubo, visita, cliente, alTerminar }: Contexto) {
  const router = useRouter();
  const { mostrar } = useToast();
  const { registrar, procesando } = useMovimiento();
  const [error, setError] = useState<string | null>(null);
  const [confirmacion, setConfirmacion] = useState<{ accion: Eleccion; detalle: string; visita: string | null } | null>(null);
  const [eligiendo, setEligiendo] = useState<Eleccion | null>(null);
  const enVisita = Boolean(visita || cliente);

  async function ejecutar(eleccion: Eleccion, confirmado = false, visitaYaAbierta: string | null = null) {
    const accion: AccionTubo = eleccion === "retiro_lleno" ? "retiro" : eleccion;
    const lleno = eleccion === "retiro_lleno";
    setError(null);
    setEligiendo(eleccion);
    try {
      // Sin visita ni cliente: para entregar o retirar primero se elige el cliente (§8.7.1).
      if ((accion === "entrega" || accion === "retiro") && !enVisita) {
        router.push(`/visita/cliente?tubo=${tubo.id}&accion=${accion}${lleno ? "&lleno=1" : ""}`);
        return;
      }
      let visitaId = visita?.id ?? visitaYaAbierta;
      const posicion = accion === "entrega" || accion === "retiro" ? await obtenerPosicion({ maximoAntiguedadMs: 120_000 }) : null;
      if (!visitaId && cliente && (accion === "entrega" || accion === "retiro")) {
        const { data, error: e } = await supabaseNavegador().rpc("abrir_visita", {
          p_cliente: cliente.id,
          p_lat: posicion?.lat,
          p_lng: posicion?.lng,
          p_precision: posicion?.precision,
        });
        if (e) throw e;
        visitaId = String(data);
      }
      const r = await registrar(
        { tubo: tubo.id, tipo: accion, cliente: visita?.clienteId ?? cliente?.id ?? null, visita: visitaId, posicion, lleno },
        confirmado,
      );
      if (!r.ok) {
        if (r.codigo === "requiere_confirmacion" && "detalle" in r) {
          setConfirmacion({ accion: eleccion, detalle: r.detalle, visita: visitaId });
          return;
        }
        setError("mensaje" in r ? r.mensaje : null);
        return;
      }
      if (alTerminar) {
        alTerminar({ visita: visitaId, accion });
        return;
      }
      if (visitaId) {
        router.replace(`/escanear?visita=${visitaId}&listo=${tubo.id}`);
        return;
      }
      mostrar(`Listo: el ${tubo.codigo} ${AVISO_LISTO[accion] ?? "quedó registrado"}`);
      router.replace("/escanear");
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setEligiendo(null);
    }
  }

  return { ejecutar, error, setError, confirmacion, setConfirmacion, eligiendo, procesando };
}
