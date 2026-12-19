"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { Check, CircleAlert, Keyboard, X } from "lucide-react";
import { Camara, type EstadoCamara } from "@/components/features/escaneo/Camara";
import { EntradaManual } from "@/components/features/escaneo/EntradaManual";
import { useAlMostrar } from "@/components/features/escaneo/useAlMostrar";
import { useLectorTeclado } from "@/components/features/escaneo/useLectorTeclado";
import { Button } from "@/components/ui/Button";
import { LinkTextButton } from "@/components/ui/LinkText";
import { cn } from "@/lib/cn";
import { normalizarCodigo } from "@/lib/codigo";

export type RespuestaSerie = {
  tono: "ok" | "alerta" | "peligro";
  titulo: string;
  bajada?: string;
  /** Algo para confirmar ("La prueba vence en 18 días… ¿Lo cargás igual?"): botón que lo registra igual. */
  confirmar?: { texto: string; hacer: () => Promise<RespuestaSerie> };
};

type Props = {
  titulo: string;
  /** Línea de avance ("3 de 5 volvieron"). */
  avance?: ReactNode;
  /** Procesa un código leído y dice cómo salió. */
  onCodigo: (codigo: string) => Promise<RespuestaSerie>;
  textoTerminar: string;
  onTerminar: () => void;
  onCerrar: () => void;
  /** Contenido extra debajo (lista de lo que falta, por ejemplo). */
  children?: ReactNode;
};

const MISMO_CODIGO_MS = 4000;
const MOSTRAR_OK_MS = 1400;

/**
 * Escaneo en serie (tandas, camión): lee, registra y vuelve a leer solo.
 * Si algo sale mal, se queda mostrando el aviso hasta que lo vea (§11).
 */
export function EscaneoSerie({ titulo, avance, onCodigo, textoTerminar, onTerminar, onCerrar, children }: Props) {
  const [estadoCamara, setEstadoCamara] = useState<EstadoCamara>("iniciando");
  const [respuesta, setRespuesta] = useState<RespuestaSerie | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [manual, setManual] = useState(false);
  const ultimo = useRef<{ codigo: string; en: number } | null>(null);
  // Si el tubo se escribió a mano, el teclado se vuelve a abrir para el siguiente (QA 18/12).
  const porTeclado = useRef(false);
  const temporizador = useRef<number | null>(null);
  useAlMostrar(() => {
    setRespuesta(null);
    setManual(false);
    ultimo.current = null;
  });

  const procesar = useCallback(
    async (texto: string, aMano = false) => {
      const codigo = normalizarCodigo(texto);
      if (!codigo) return;
      const ahora = Date.now();
      // La cámara sigue viendo la misma etiqueta: no se registra dos veces.
      if (!aMano && ultimo.current?.codigo === codigo && ahora - ultimo.current.en < MISMO_CODIGO_MS) return;
      ultimo.current = { codigo, en: ahora };
      setManual(false);
      setProcesando(true);
      if (temporizador.current) window.clearTimeout(temporizador.current);
      try {
        const r = await onCodigo(codigo);
        setRespuesta(r);
        if (porTeclado.current && r.tono === "ok") setManual(true);
        porTeclado.current = false;
        if (r.tono === "ok") temporizador.current = window.setTimeout(() => setRespuesta(null), MOSTRAR_OK_MS);
      } finally {
        setProcesando(false);
      }
    },
    [onCodigo],
  );

  const sinCamara = estadoCamara === "sin-permiso" || estadoCamara === "sin-camara";
  const pausada = procesando || manual || (respuesta !== null && respuesta.tono !== "ok");
  // Lector de códigos USB o Bluetooth.
  useLectorTeclado((c) => void procesar(c, true), !manual && !procesando);

  return (
    <div className="superficie-oscura fixed inset-0 z-50 flex flex-col bg-tinta text-blanco compu:[&>.relative]:mx-auto compu:[&>.relative]:w-full compu:[&>.relative]:max-w-[40rem]">
      {!sinCamara && <Camara pausada={pausada} onLeido={(c) => void procesar(c)} onEstado={setEstadoCamara} />}

      <div className="relative z-10 flex flex-col gap-3 px-5 pt-[max(1rem,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={onCerrar}
          className="flex min-h-12 items-center gap-2 self-start rounded-full bg-tinta px-4 text-boton-s font-bold"
        >
          <X aria-hidden className="size-6" />
          Cerrar
        </button>
        <h1 className="text-center text-h2 text-balance">{titulo}</h1>
        {avance && (
          <p role="status" className="self-center rounded-full bg-tinta px-4 py-1.5 text-cuerpo font-bold">
            {avance}
          </p>
        )}
      </div>

      <div className="relative z-10 mt-auto flex max-h-[60dvh] flex-col gap-3 overflow-y-auto px-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
        {respuesta && (
          <div
            role={respuesta.tono === "ok" ? "status" : "alert"}
            className={cn(
              "flex items-center gap-3 rounded-tarjeta p-4",
              respuesta.tono === "ok" ? "bg-ok text-blanco" : "bg-tarjeta text-tinta",
            )}
          >
            <span
              className={cn(
                "flex size-11 shrink-0 items-center justify-center rounded-full",
                respuesta.tono === "ok" ? "bg-tarjeta text-ok" : respuesta.tono === "alerta" ? "bg-alerta-bg text-alerta-texto" : "bg-peligro-bg text-peligro",
              )}
            >
              {respuesta.tono === "ok" ? <Check aria-hidden className="size-6" strokeWidth={3} /> : <CircleAlert aria-hidden className="size-6" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-cuerpo-l font-bold">{respuesta.titulo}</p>
              {respuesta.bajada && <p className="text-secundario">{respuesta.bajada}</p>}
            </div>
            {respuesta.tono !== "ok" && (
              <div className="flex shrink-0 flex-col gap-2">
                {respuesta.confirmar && (
                  <Button
                    tamanio="M"
                    procesando={procesando}
                    onClick={() => {
                      const c = respuesta.confirmar!;
                      setProcesando(true);
                      void c
                        .hacer()
                        .then((r) => {
                          setRespuesta(r);
                          if (r.tono === "ok") temporizador.current = window.setTimeout(() => setRespuesta(null), MOSTRAR_OK_MS);
                        })
                        .finally(() => setProcesando(false));
                    }}
                  >
                    {respuesta.confirmar.texto}
                  </Button>
                )}
                <Button variante="outline" tamanio="M" onClick={() => setRespuesta(null)}>
                  {respuesta.confirmar ? "No" : "Seguir"}
                </Button>
              </div>
            )}
          </div>
        )}
        <div className="flex flex-col gap-3 rounded-tarjeta bg-tarjeta p-4 text-tinta">
          {sinCamara && (
            <p className="text-cuerpo">
              {estadoCamara === "sin-permiso" ? "La cámara no tiene permiso." : "No encontramos la cámara."} Escribí el número grabado de cada tubo.
            </p>
          )}
          <LinkTextButton onClick={() => setManual(true)} icono={<Keyboard aria-hidden />} className="self-center">
            No lee: escribir el número grabado
          </LinkTextButton>
          {children}
          <Button tamanio="L" ancho onClick={onTerminar} disabled={procesando}>
            {textoTerminar}
          </Button>
        </div>
      </div>

      <EntradaManual
        abierta={manual}
        onCerrar={() => setManual(false)}
        onBuscar={(t) => {
          porTeclado.current = true;
          void procesar(t, true);
        }}
        buscando={procesando}
        aviso={respuesta?.tono === "ok" ? `Listo: ${respuesta.titulo}` : null}
      />
    </div>
  );
}
