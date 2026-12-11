"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Flashlight, FlashlightOff, ZoomIn } from "lucide-react";
import { crearConfirmador, crearLector } from "@/lib/escaneo";
import { cn } from "@/lib/cn";

export type EstadoCamara = "iniciando" | "leyendo" | "sin-permiso" | "sin-camara";

type Props = {
  /** Mientras está pausada no analiza (por ejemplo, con la tarjeta del tubo leído abierta). */
  pausada: boolean;
  onLeido: (codigo: string) => void;
  onEstado?: (estado: EstadoCamara) => void;
  /** Segundos sin leer desde que arrancó (para las pistas). */
  onSegundos?: (segundos: number) => void;
};

type Capacidades = MediaTrackCapabilities & { torch?: boolean; zoom?: { min: number; max: number } };
type Restriccion = MediaTrackConstraintSet & { torch?: boolean; zoom?: number };

const INTERVALO_MS = 100; // ~10 por segundo (§10)

/**
 * Cámara trasera a pantalla completa con marco apaisado (§9.4, §10): analiza solo la zona del marco,
 * acepta 2 lecturas iguales seguidas, linterna y "Acercar" si el celu los tiene.
 */
export function Camara({ pausada, onLeido, onEstado, onSegundos }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  const pista = useRef<MediaStreamTrack | null>(null);
  const pausadaRef = useRef(pausada);
  const onLeidoRef = useRef(onLeido);
  const [linterna, setLinterna] = useState<boolean | null>(null);
  const [zoom, setZoom] = useState<{ max: number; activo: boolean } | null>(null);

  useEffect(() => {
    pausadaRef.current = pausada;
    onLeidoRef.current = onLeido;
  });

  useEffect(() => {
    let cancelado = false;
    let flujo: MediaStream | null = null;
    let cuadro = 0;
    let ultimo = 0;
    let inicio = Date.now();
    let ultimoSegundo = -1;
    const confirmar = crearConfirmador();
    const lienzo = document.createElement("canvas");
    const ctx = lienzo.getContext("2d", { willReadFrequently: true });

    async function arrancar() {
      onEstado?.("iniciando");
      if (!navigator.mediaDevices?.getUserMedia) {
        onEstado?.("sin-camara");
        return;
      }
      try {
        flujo = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
      } catch (e) {
        const nombre = e instanceof DOMException ? e.name : "";
        onEstado?.(nombre === "NotAllowedError" || nombre === "SecurityError" ? "sin-permiso" : "sin-camara");
        return;
      }
      if (cancelado || !video.current) {
        flujo.getTracks().forEach((t) => t.stop());
        return;
      }
      const track = flujo.getVideoTracks()[0] ?? null;
      pista.current = track;
      const cap = (track?.getCapabilities?.() ?? {}) as Capacidades;
      setLinterna(cap.torch ? false : null);
      setZoom(cap.zoom && cap.zoom.max >= 1.5 ? { max: cap.zoom.max, activo: false } : null);

      video.current.srcObject = flujo;
      await video.current.play().catch(() => undefined);
      const lector = await crearLector();
      onEstado?.("leyendo");
      inicio = Date.now();

      const ciclo = async (ahora: number) => {
        if (cancelado) return;
        cuadro = requestAnimationFrame(ciclo);
        const segundos = Math.floor((Date.now() - inicio) / 1000);
        if (segundos !== ultimoSegundo) {
          ultimoSegundo = segundos;
          onSegundos?.(segundos);
        }
        if (pausadaRef.current) {
          inicio = Date.now();
          return;
        }
        if (ahora - ultimo < INTERVALO_MS || !video.current || !marco.current || !ctx) return;
        ultimo = ahora;
        const v = video.current;
        if (!v.videoWidth) return;
        // Zona del marco en coordenadas del video (object-cover), con margen.
        const rv = v.getBoundingClientRect();
        const rm = marco.current.getBoundingClientRect();
        const escala = Math.max(rv.width / v.videoWidth, rv.height / v.videoHeight);
        const dx = (rv.width - v.videoWidth * escala) / 2;
        const dy = (rv.height - v.videoHeight * escala) / 2;
        const margen = 0.35;
        const x = Math.max(0, (rm.left - rv.left - dx) / escala - (rm.width / escala) * margen);
        const y = Math.max(0, (rm.top - rv.top - dy) / escala - (rm.height / escala) * margen);
        const w = Math.min(v.videoWidth - x, (rm.width / escala) * (1 + 2 * margen));
        const h = Math.min(v.videoHeight - y, (rm.height / escala) * (1 + 2 * margen));
        lienzo.width = Math.round(w);
        lienzo.height = Math.round(h);
        ctx.drawImage(v, x, y, w, h, 0, 0, lienzo.width, lienzo.height);
        try {
          const leidos = await lector.detectar(lienzo);
          const aceptado = confirmar(leidos[0]?.trim() || null);
          if (aceptado && !pausadaRef.current) {
            navigator.vibrate?.(60);
            onLeidoRef.current(aceptado);
          }
        } catch {
          // Un cuadro que no se pudo analizar no corta el escaneo.
        }
      };
      cuadro = requestAnimationFrame(ciclo);
    }

    void arrancar();
    return () => {
      cancelado = true;
      cancelAnimationFrame(cuadro);
      // Detener la cámara al salir de la pantalla (§10).
      flujo?.getTracks().forEach((t) => t.stop());
      pista.current = null;
    };
    // onEstado y onSegundos son estables (setState del padre).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const alternarLinterna = useCallback(async () => {
    const track = pista.current;
    if (!track || linterna === null) return;
    const nueva = !linterna;
    try {
      await track.applyConstraints({ advanced: [{ torch: nueva } as Restriccion] });
      setLinterna(nueva);
    } catch {
      setLinterna(null);
    }
  }, [linterna]);

  const alternarZoom = useCallback(async () => {
    const track = pista.current;
    if (!track || !zoom) return;
    const activo = !zoom.activo;
    try {
      await track.applyConstraints({ advanced: [{ zoom: activo ? Math.min(2, zoom.max) : 1 } as Restriccion] });
      setZoom({ ...zoom, activo });
    } catch {
      setZoom(null);
    }
  }, [zoom]);

  return (
    <div className="absolute inset-0 overflow-hidden bg-tinta">
      <video ref={video} playsInline muted autoPlay className="size-full object-cover" aria-hidden />
      {/* Marco apaisado ≈ 170 × 108 con línea de escaneo (§9.4) */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div ref={marco} className="relative h-[6.75rem] w-[10.625rem]">
          {(["top-0 left-0 border-t-4 border-l-4 rounded-tl-xl", "top-0 right-0 border-t-4 border-r-4 rounded-tr-xl", "bottom-0 left-0 border-b-4 border-l-4 rounded-bl-xl", "bottom-0 right-0 border-b-4 border-r-4 rounded-br-xl"] as const).map((c) => (
            <span key={c} className={cn("absolute size-7 border-blanco", c)} />
          ))}
          {!pausada && <span className="absolute inset-x-3 top-1/2 h-0.5 animate-escaneo rounded-full bg-accion" />}
        </div>
      </div>
      <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 flex flex-col gap-3">
        {linterna !== null && (
          <button
            type="button"
            onClick={alternarLinterna}
            aria-pressed={linterna}
            aria-label={linterna ? "Apagar la linterna" : "Prender la linterna"}
            className={cn(
              "flex size-14 items-center justify-center rounded-full",
              linterna ? "bg-tarjeta text-tinta" : "bg-tinta/70 text-blanco",
            )}
          >
            {linterna ? <FlashlightOff aria-hidden className="size-7" /> : <Flashlight aria-hidden className="size-7" />}
          </button>
        )}
        {zoom && (
          <button
            type="button"
            onClick={alternarZoom}
            aria-pressed={zoom.activo}
            className={cn(
              "flex min-h-14 items-center gap-1.5 rounded-full px-4 text-boton-s font-bold",
              zoom.activo ? "bg-tarjeta text-tinta" : "bg-tinta/70 text-blanco",
            )}
          >
            <ZoomIn aria-hidden className="size-6" />
            Acercar
          </button>
        )}
      </div>
    </div>
  );
}
