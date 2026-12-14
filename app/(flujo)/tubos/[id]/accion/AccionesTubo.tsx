"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownToLine, CircleAlert, RefreshCw, ShieldCheck, Truck, Undo2, Upload } from "lucide-react";
import { useMovimiento, type TipoMovimiento } from "@/components/features/movimientos/useMovimiento";
import { AlertRow } from "@/components/ui/AlertRow";
import { CardDark } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LinkText } from "@/components/ui/LinkText";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { TuboDibujo } from "@/components/ui/TuboDibujo";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { mensajeDeError } from "@/lib/errores";
import { ESTADOS_TUBO, accionesPosibles, textoEstado, type AccionTubo, type EstadoTubo } from "@/lib/estados";
import { fechaCorta } from "@/lib/fechas";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { obtenerPosicion } from "@/lib/ubicacion";
import { linkWhatsApp } from "@/lib/whatsapp";

type Props = {
  tubo: {
    id: string;
    codigo: string;
    gas: string;
    capacidad: string | null;
    estado: EstadoTubo;
    clienteId: string | null;
    clienteNombre: string | null;
    phVence: string | null;
    /** Calculado en el servidor con la fecha de Argentina. */
    phVencida: boolean;
  };
  esDuenio: boolean;
  /**
   * Prueba hidráulica: días que faltan para que venza, días de aviso y "Días antes del vencimiento para dejar
   * de entregar" (Configuración). Dentro de ese plazo, lo primero es mandarlo a prueba (QA 13/12).
   */
  prueba?: { dias: number | null; aviso: number; entrega: number };
  /** Teléfono del negocio para "Reportar un problema" (solo empleado). */
  telefonoNegocio?: string | null;
  /** Visita en curso: solo se elige entregar o retirar (§8.7.2). */
  visita: { id: string; clienteId: string; clienteNombre: string } | null;
  /** "¿Dejás otro acá?": cliente ya elegido, se abre una visita nueva ahí. */
  cliente: { id: string; nombre: string } | null;
};

/** "31/12/2026" (la fecha de vencimiento viene a mediodía UTC). */
const diaCompleto = (d: Date) => `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;

const MESES = ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sep.", "oct.", "nov.", "dic."];

type Opcion = { titulo: string; bajada?: string; icono: ReactNode; tono: string };

/** Las acciones de la base más "Lo retiro lleno" (un retiro en el que el tubo vuelve lleno). */
type Eleccion = AccionTubo | "retiro_lleno";

function opcion(accion: Eleccion, estado: EstadoTubo, destino: string | null): Opcion {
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

const AVISO_LISTO: Partial<Record<TipoMovimiento, string>> = {
  envio_recarga: "salió a recargar",
  vuelta_recarga: "volvió lleno al galpón",
  envio_prueba: "salió a prueba hidráulica",
  carga_camion: "quedó arriba del camión",
  descarga_camion: "quedó en el galpón",
};

/** ¿Qué hacés con este tubo? (§9.5): opciones grandes con la más probable arriba y en naranja. */
export function AccionesTubo({ tubo, esDuenio, prueba, telefonoNegocio = null, visita, cliente }: Props) {
  const router = useRouter();
  const { mostrar } = useToast();
  const { registrar, procesando } = useMovimiento();
  const [error, setError] = useState<string | null>(null);
  const [confirmacion, setConfirmacion] = useState<{ accion: Eleccion; detalle: string; visita: string | null } | null>(null);
  const [eligiendo, setEligiendo] = useState<Eleccion | null>(null);

  // Next conserva la pantalla al navegar (Activity): al volver a mostrarse, sin errores viejos.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setError(null);
    setConfirmacion(null);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [tubo.id, tubo.estado, visita?.id, cliente?.id]);

  const destino = visita?.clienteNombre ?? cliente?.nombre ?? null;
  const enVisita = Boolean(visita || cliente);
  const vence = tubo.phVence ? new Date(`${tubo.phVence}T12:00:00Z`) : null;
  const vencida = tubo.phVencida;
  const posibles = accionesPosibles(tubo.estado, esDuenio).filter((a) => !enVisita || a === "entrega" || a === "retiro");
  // Con la prueba vencida no se ofrece entregar (§8.1); la base lo bloquea igual.
  // Y lo primero (el botón naranja) pasa a ser mandarlo a prueba.
  const diasPh = prueba?.dias ?? null;
  const porVencer = !vencida && diasPh !== null && diasPh <= (prueba?.aviso ?? 60);
  // Vence dentro del plazo para dejar de entregar: se le vencería en el cliente. Entregar queda como segunda
  // opción (y la base pide confirmarlo).
  const vencePronto = porVencer && diasPh < (prueba?.entrega ?? 30);
  const sinVencidas: AccionTubo[] = vencida
    ? [...posibles.filter((a) => a === "envio_prueba"), ...posibles.filter((a) => a !== "entrega" && a !== "envio_prueba")]
    : vencePronto
      ? [...posibles.filter((a) => a === "envio_prueba"), ...posibles.filter((a) => a !== "envio_prueba")]
      : posibles;
  // "Lo retiro lleno" va justo después de "Lo retiro vacío".
  const acciones: Eleccion[] = sinVencidas.flatMap((a): Eleccion[] => (a === "retiro" ? ["retiro", "retiro_lleno"] : [a]));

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
      if (visitaId) {
        router.replace(`/visita/${visitaId}`);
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

  return (
    <div className="flex flex-col gap-5">
      <CardDark className="flex items-center gap-4">
        <TuboDibujo className="h-30 w-14 shrink-0" />
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="codigo text-h2 [overflow-wrap:anywhere]">{tubo.codigo}</p>
          <p className="text-cuerpo text-sobre-oscuro-suave">
            {tubo.gas}
            {tubo.capacidad ? ` · ${tubo.capacidad}` : ""}
          </p>
          {/* Con la prueba vencida el estado va como alerta, aunque esté lleno: no se puede entregar. */}
          <StatusBadge estado={vencida && tubo.estado !== "baja" ? "peligro" : ESTADOS_TUBO[tubo.estado].tono} solido className="self-start">
            {vencida && tubo.estado !== "baja" ? `${textoEstado(tubo.estado, tubo.clienteNombre)} · prueba vencida` : textoEstado(tubo.estado, tubo.clienteNombre)}
          </StatusBadge>
          {vence && !porVencer && (
            <p className={cn("text-secundario", vencida ? "font-bold text-blanco" : "text-sobre-oscuro-suave")}>
              {vencida
                ? `Prueba hidráulica vencida desde el ${fechaCorta(vence)}`
                : `Prueba hidráulica al día hasta ${MESES[vence.getUTCMonth()]} ${vence.getUTCFullYear()}`}
            </p>
          )}
        </div>
      </CardDark>

      <h1 className="text-h2">
        {destino ? `¿Qué hacés con este tubo en ${destino}?` : "¿Qué hacés con este tubo?"}
      </h1>

      {error && (
        <div role="alert">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}
      {vencida && posibles.includes("entrega") && (
        <AlertRow tono="alerta" titulo="Con la prueba vencida no se puede entregar." bajada="Mandalo a prueba hidráulica." />
      )}
      {/* Mismo estilo que en Avisos: en amarillo, con la fecha y los días que faltan. */}
      {porVencer && vence && (
        <AlertRow
          tono="alerta"
          titulo={`La prueba vence el ${diaCompleto(vence)} (${diasPh === 0 ? "hoy" : diasPh === 1 ? "mañana" : `en ${diasPh} días`}).`}
          bajada={vencePronto && posibles.includes("entrega") ? "Se le vencería en el cliente: mejor mandalo a prueba." : undefined}
        />
      )}

      {acciones.length === 0 ? (
        <AlertRow
          tono="alerta"
          icono={<CircleAlert />}
          titulo={
            tubo.estado === "baja"
              ? "Este tubo está dado de baja."
              : esDuenio
                ? "Por ahora no hay nada para hacer con este tubo desde acá."
                : "Con este tubo no tenés nada para hacer. Avisale al dueño."
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {acciones.map((accion, i) => {
            const base = opcion(accion, tubo.estado, destino);
            const o = vencePronto && accion === "entrega" ? { ...base, bajada: "Pide confirmar: la prueba vence pronto" } : base;
            const principal = i === 0;
            return (
              <button
                key={accion}
                type="button"
                disabled={procesando || eligiendo !== null}
                aria-busy={eligiendo === accion || undefined}
                onClick={() => ejecutar(accion)}
                className={cn(
                  "flex min-h-19 items-center gap-4 rounded-boton-l px-4 py-3 text-left transition-transform active:translate-y-0.5 disabled:opacity-55",
                  principal
                    ? "bg-accion text-blanco shadow-accion hover:bg-accion-hover"
                    : "border-[1.5px] border-borde bg-tarjeta text-tinta hover:bg-hover",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "flex size-12 shrink-0 items-center justify-center rounded-icono [&_svg]:size-6",
                    principal ? "bg-tarjeta text-accion" : o.tono,
                  )}
                >
                  {o.icono}
                </span>
                <span className="min-w-0">
                  <span className="block text-boton-l font-bold">{o.titulo}</span>
                  {o.bajada && (
                    <span className={cn("block text-secundario", principal ? "text-blanco" : "text-tinta-media")}>
                      {o.bajada}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {esDuenio && tubo.estado === "prueba" && (
        <AlertRow tono="alerta" titulo="La vuelta de la prueba se registra desde Tandas, con la fecha nueva." href="/tandas" />
      )}
      <div className="mt-2 flex flex-wrap justify-between gap-3">
        {esDuenio && <LinkText href={`/tubos/${tubo.id}`}>Ver hoja de vida</LinkText>}
        {!esDuenio && telefonoNegocio && (
          <a
            href={linkWhatsApp(telefonoNegocio, `Hay un problema con el tubo ${tubo.codigo}: `)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center text-cuerpo font-bold underline"
          >
            Reportar un problema
          </a>
        )}
      </div>

      <ConfirmDialog
        abierto={confirmacion !== null}
        titulo="¿Seguís?"
        mensaje={confirmacion?.detalle ?? ""}
        textoConfirmar="Sí, seguir"
        procesando={procesando}
        onCancelar={() => setConfirmacion(null)}
        onConfirmar={() => {
          const c = confirmacion;
          setConfirmacion(null);
          if (c) void ejecutar(c.accion, true, c.visita);
        }}
      />
    </div>
  );
}
