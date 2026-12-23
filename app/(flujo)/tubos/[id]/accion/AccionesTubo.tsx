"use client";

import { useEffect } from "react";
import { CircleAlert, TriangleAlert } from "lucide-react";
import { opcionTubo, ordenarAcciones, useAccionTubo } from "@/components/features/movimientos/accionTubo";
import { AlertRow } from "@/components/ui/AlertRow";
import { CardDark } from "@/components/ui/Card";
import { TuboDibujo } from "@/components/ui/TuboDibujo";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LinkText } from "@/components/ui/LinkText";
import { cn } from "@/lib/cn";
import { dondeEsta, type EstadoTubo } from "@/lib/estados";
import { fechaCorta } from "@/lib/fechas";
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
    /** Cliente dueño del tubo; null = es nuestro. */
    duenioNombre: string | null;
    phVence: string | null;
    /** Calculado en el servidor con la fecha de Argentina. */
    phVencida: boolean;
    /** Días desde el último movimiento (solo el dueño lo ve). */
    dias?: number | null;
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

/** ¿Qué hacés con este tubo? (§9.5): opciones grandes con la más probable arriba y en naranja. */
export function AccionesTubo({ tubo, esDuenio, prueba, telefonoNegocio = null, visita, cliente }: Props) {
  const { ejecutar, error, setError, confirmacion, setConfirmacion, eligiendo, procesando } = useAccionTubo({ tubo, visita, cliente });

  // Next conserva la pantalla al navegar (Activity): al volver a mostrarse, sin errores viejos.
  useEffect(() => {
    setError(null);
    setConfirmacion(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tubo.id, tubo.estado, visita?.id, cliente?.id]);

  const destino = visita?.clienteNombre ?? cliente?.nombre ?? null;
  const enVisita = Boolean(visita || cliente);
  const vence = tubo.phVence ? new Date(`${tubo.phVence}T12:00:00Z`) : null;
  const vencida = tubo.phVencida;
  const { posibles, acciones, porVencer, vencePronto, diasPh } = ordenarAcciones({ estado: tubo.estado, esDuenio, enVisita, phVencida: vencida, prueba });

  return (
    <div className="flex flex-col gap-5">
      <CardDark className="flex items-center gap-4">
        <TuboDibujo className="h-30 w-14 shrink-0" />
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="codigo text-h2 [overflow-wrap:anywhere]">{tubo.codigo}</p>
          {/* Benchmarking UX (Sortly): lo primero, dónde está y desde cuándo. */}
          <p className="text-cuerpo-l font-bold">{dondeEsta(tubo.estado, tubo.clienteNombre, tubo.dias ?? null)}</p>
          <p className="text-cuerpo text-sobre-oscuro-suave">
            {tubo.gas}
            {tubo.capacidad ? ` · ${tubo.capacidad}` : ""}
          </p>
          {tubo.duenioNombre && <p className="text-cuerpo font-bold">Es de {tubo.duenioNombre}</p>}
          {vence && !porVencer && !vencida && (
            <p className="text-secundario text-sobre-oscuro-suave">{`Prueba hidráulica al día hasta ${MESES[vence.getUTCMonth()]} ${vence.getUTCFullYear()}`}</p>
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
      {vencida && vence && tubo.estado !== "baja" && (
        <AlertRow
          tono="peligro"
          icono={<TriangleAlert />}
          titulo={`Prueba hidráulica vencida desde el ${fechaCorta(vence)}`}
          bajada={posibles.includes("entrega") ? (esDuenio ? "No se puede entregar: mandalo a prueba hidráulica." : "No se puede entregar. Avisale al dueño para mandarlo a prueba.") : undefined}
        />
      )}
      {/* Mismo estilo que en Avisos: en amarillo, con la fecha y los días que faltan. */}
      {porVencer && vence && (
        <AlertRow
          tono="alerta"
          titulo={`La prueba vence el ${diaCompleto(vence)} (${diasPh === 0 ? "hoy" : diasPh === 1 ? "mañana" : `en ${diasPh} días`}).`}
          bajada={vencePronto && posibles.includes("entrega") ? (esDuenio ? "Se le vencería en el cliente: mejor mandalo a prueba." : "Se le vencería en el cliente: avisale al dueño.") : undefined}
        />
      )}

      {acciones.length === 0 && vencida && !esDuenio && tubo.estado !== "baja" ? null : acciones.length === 0 ? (
        // Empleado con la prueba vencida: ya lo dice el aviso rojo de arriba ("Avisale al dueño").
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
            const base = opcionTubo(accion, tubo.estado, destino);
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
                    : "border border-divisor bg-tarjeta text-tinta hover:bg-hover",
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
