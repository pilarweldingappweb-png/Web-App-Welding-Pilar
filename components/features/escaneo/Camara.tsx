"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Flashlight, FlashlightOff, LoaderCircle, ZoomIn } from "lucide-react";
import { crearConfirmador, crearLector, enfocar, estadoLector, type Lector } from "@/lib/escaneo";
import { confirmarLectura } from "@/lib/sonido";
import { cn } from "@/lib/cn";

export type EstadoCamara = "iniciando" | "leyendo" | "sin-permiso" | "sin-camara";

type Props = {
  /** Mientras está pausada no analiza (por ejemplo, con la tarjeta del tubo leído abierta). */
  pausada: boolean;
  onLeido: (codigo: string) => void;
  onEstado?: (estado: EstadoCamara) => void;
  /** Segundos sin leer desde que arrancó (para las pistas). */
  onSegundos?: (segundos: number) => void;
  /** /escanear?debug=1 (solo dueño): muestra qué pasa con cada análisis (QA 14/12, iPhone). */
  diagnostico?: boolean;
};

type Capacidades = MediaTrackCapabilities & { torch?: boolean; zoom?: { min: number; max: number }; focusMode?: string[] };
type Restriccion = MediaTrackConstraintSet & { torch?: boolean; zoom?: number; focusMode?: string };
type Zona = { x: number; y: number; w: number; h: number };

/** ~5 análisis por segundo, uno por vez: en el iPhone cada uno tarda y no deben pisarse (QA 14/12). */
const PERIODO_MS = 200;
/** Giros que se prueban en la zona del marco (etiqueta inclinada en el hombro del tubo). */
const ANGULOS = [0, -3, 3, -6, 6, -12, 12, -18, 18, -24, 24, -30, 30];
/** Tiempo para probar ángulos en cada análisis: el iPhone prueba menos por vez, pero los recorre igual. */
const PRESUPUESTO_MS = 120;
/** El cuadro completo se analiza reducido a este ancho. */
const ANCHO_MAXIMO = 1280;
/**
 * Cómo se prepara la zona del marco, una forma por vuelta: agrandada y con más nitidez (ver `enfocar`).
 * Con fotos de las etiquetas reales (15/12) ninguna forma sola leía todas; rotando entre estas, sí.
 */
const FORMAS_MARCO = [
  { escala: 1.5, nitida: false },
  { escala: 1.25, nitida: true },
  { escala: 2, nitida: true },
  { escala: 1, nitida: true },
] as const;
/** Tope de ancho de la zona del marco ya agrandada, para que cada análisis no tarde demasiado. */
const ANCHO_MARCO_MAXIMO = 2000;

export type Diagnostico = {
  detector: string;
  wasm: string;
  video: string;
  porSegundo: number;
  ultimoMs: number | null;
  promedioMs: number | null;
  zona: string;
  ultimo: string;
  error: string | null;
};

/**
 * Zona del marco en coordenadas del video. El video se ve con `object-fit: cover`: se escala para cubrir
 * y se recorta centrado. `videoWidth/Height` ya vienen en la orientación en que se muestra (también en el
 * iPhone). Con margen, porque la etiqueta casi nunca queda justa dentro del marco.
 */
function zonaDelMarco(v: HTMLVideoElement, marco: HTMLElement): Zona | null {
  const rv = v.getBoundingClientRect();
  const rm = marco.getBoundingClientRect();
  if (!v.videoWidth || !v.videoHeight || !rv.width || !rv.height) return null;
  const escala = Math.max(rv.width / v.videoWidth, rv.height / v.videoHeight);
  const dx = (rv.width - v.videoWidth * escala) / 2;
  const dy = (rv.height - v.videoHeight * escala) / 2;
  // Generoso: la etiqueta casi nunca queda justa en el marco, y si queda inclinada ocupa más.
  const margen = 0.75;
  const x = (rm.left - rv.left - dx) / escala - (rm.width / escala) * margen;
  const y = (rm.top - rv.top - dy) / escala - (rm.height / escala) * margen;
  const w = (rm.width / escala) * (1 + 2 * margen);
  const h = (rm.height / escala) * (1 + 2 * margen);
  const zona = { x: Math.max(0, x), y: Math.max(0, y), w: Math.min(v.videoWidth - Math.max(0, x), w), h: Math.min(v.videoHeight - Math.max(0, y), h) };
  return zona.w >= 64 && zona.h >= 32 ? zona : null;
}

/**
 * Cámara trasera a pantalla completa con marco apaisado (§9.4, §10). Analiza, alternando, la zona del
 * marco y el cuadro completo (reducido a 1280 px), así lee aunque la etiqueta no esté justo en el marco.
 * Linterna y "Acercar" si el celu los tiene.
 */
export function Camara({ pausada, onLeido, onEstado, onSegundos, diagnostico = false }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  const pista = useRef<MediaStreamTrack | null>(null);
  const pausadaRef = useRef(pausada);
  const onLeidoRef = useRef(onLeido);
  const [linterna, setLinterna] = useState<boolean | null>(null);
  const [zoom, setZoom] = useState<{ max: number; activo: boolean } | null>(null);
  const [diag, setDiag] = useState<Diagnostico | null>(null);
  // Qué está pasando, para que no parezca que no anda (QA 14/12): en el iPhone el lector tarda en prepararse.
  const [fase, setFase] = useState<"camara" | "lector" | "listo" | "sin-lector">("camara");
  const [recuadro, setRecuadro] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

  useEffect(() => {
    pausadaRef.current = pausada;
    onLeidoRef.current = onLeido;
  });

  useEffect(() => {
    let cancelado = false;
    let flujo: MediaStream | null = null;
    let temporizador = 0;
    let reloj = 0;
    let inicio = Date.now();
    let vuelta = 0;
    let vueltaMarco = 0;
    let proximoAngulo = 0;
    const confirmar = crearConfirmador();
    const lienzo = document.createElement("canvas");
    const ctx = lienzo.getContext("2d", { willReadFrequently: true });
    // Datos del diagnóstico: se juntan acá y se muestran dos veces por segundo.
    const d = { tiempos: [] as number[], momentos: [] as number[], ultimoMs: null as number | null, zona: "—", ultimo: "nada todavía", error: null as string | null, enfoque: "—" };

    function publicarDiagnostico() {
      const v = video.current;
      const e = estadoLector();
      const ahora = performance.now();
      d.momentos = d.momentos.filter((t) => ahora - t < 1000);
      setDiag({
        detector:
          e.tipo === "mixto"
            ? `nativo + zxing-wasm ${e.version ?? ""}`
            : e.tipo === "nativo"
              ? "nativo (BarcodeDetector)"
              : e.tipo === "zxing"
                ? `zxing-wasm ${e.version ?? ""}`
                : "eligiendo…",
        wasm: e.wasm === "cargado" ? `cargado (${e.wasmMs} ms, /zxing/zxing_reader.wasm)` : e.wasm === "error" ? `ERROR: ${e.error ?? "sin detalle"}` : e.wasm,
        video: v?.videoWidth ? `${v.videoWidth} × ${v.videoHeight} (pantalla ${Math.round(v.clientWidth)} × ${Math.round(v.clientHeight)}, dpr ${window.devicePixelRatio}, enfoque: ${d.enfoque})` : "sin imagen todavía",
        porSegundo: d.momentos.length,
        ultimoMs: d.ultimoMs,
        promedioMs: d.tiempos.length ? Math.round(d.tiempos.reduce((a, b) => a + b, 0) / d.tiempos.length) : null,
        zona: d.zona,
        ultimo: d.ultimo,
        error: d.error,
      });
    }

    function mostrarRecuadro(v: HTMLVideoElement, z: Zona) {
      const escala = Math.max(v.clientWidth / v.videoWidth, v.clientHeight / v.videoHeight);
      const dx = (v.clientWidth - v.videoWidth * escala) / 2;
      const dy = (v.clientHeight - v.videoHeight * escala) / 2;
      setRecuadro({ left: dx + z.x * escala, top: dy + z.y * escala, width: z.w * escala, height: z.h * escala });
    }

    async function analizar(lector: Lector) {
      if (cancelado) return;
      const segundos = Math.floor((Date.now() - inicio) / 1000);
      onSegundos?.(segundos);
      let duracion = 0;
      const v = video.current;
      if (pausadaRef.current) {
        inicio = Date.now();
      } else if (v && v.videoWidth && ctx) {
        // Una vuelta la zona del marco y otra el cuadro completo.
        const zonaMarco = marco.current ? zonaDelMarco(v, marco.current) : null;
        const usarMarco = zonaMarco !== null && vuelta % 2 === 0;
        vuelta++;
        const z: Zona = usarMarco ? zonaMarco : { x: 0, y: 0, w: v.videoWidth, h: v.videoHeight };
        const forma = usarMarco ? FORMAS_MARCO[vueltaMarco++ % FORMAS_MARCO.length] : undefined;
        const nitida = forma?.nitida ?? false;
        const reduccion = forma ? Math.min(forma.escala, Math.max(1, ANCHO_MARCO_MAXIMO / z.w)) : Math.min(1, ANCHO_MAXIMO / z.w);
        const rw = Math.max(1, Math.round(z.w * reduccion));
        const rh = Math.max(1, Math.round(z.h * reduccion));
        // En la zona del marco, con zxing, se prueba también girada unos grados: la etiqueta pegada en el
        // hombro del tubo queda inclinada y curvada, y con barras tan bajas zxing solo la lee derecha
        // (QA 14/12). Tantos ángulos como entren en ~120 ms; el próximo análisis sigue desde donde quedó.
        const girar = usarMarco && lector.tipo !== "nativo";
        const t0 = performance.now();
        let probados = 0;
        let leido: string | null = null;
        let angulo = 0;
        do {
          angulo = girar ? (ANGULOS[proximoAngulo % ANGULOS.length] ?? 0) : 0;
          if (girar) proximoAngulo++;
          const rad = (angulo * Math.PI) / 180;
          const ancho = Math.round(Math.abs(rw * Math.cos(rad)) + Math.abs(rh * Math.sin(rad)));
          const alto = Math.round(Math.abs(rw * Math.sin(rad)) + Math.abs(rh * Math.cos(rad)));
          lienzo.width = ancho;
          lienzo.height = alto;
          if (angulo !== 0) {
            ctx.fillStyle = "#808080";
            ctx.fillRect(0, 0, ancho, alto);
            ctx.translate(ancho / 2, alto / 2);
            ctx.rotate(rad);
            ctx.drawImage(v, z.x, z.y, z.w, z.h, -rw / 2, -rh / 2, rw, rh);
            ctx.setTransform(1, 0, 0, 1, 0, 0);
          } else {
            ctx.drawImage(v, z.x, z.y, z.w, z.h, 0, 0, rw, rh);
          }
          // Copia de los píxeles: el lienzo se puede volver a dibujar mientras se analiza.
          const crudo = ctx.getImageData(0, 0, ancho, alto);
          const imagen = nitida ? enfocar(crudo) : crudo;
          try {
            const leidos = await lector.detectar(imagen);
            leido = leidos[0]?.trim() || null;
            d.error = null;
          } catch (e) {
            // Un cuadro que no se pudo analizar no corta el escaneo.
            d.error = e instanceof Error ? e.message : String(e);
          }
          probados++;
        } while (girar && !leido && !cancelado && probados < ANGULOS.length && performance.now() - t0 < PRESUPUESTO_MS);
        if (leido) d.ultimo = `${leido} (${usarMarco ? "marco" : "cuadro completo"}${nitida ? ", nítida" : ""}${angulo ? `, girada ${angulo}°` : ""})`;
        const aceptado = confirmar(leido);
        if (aceptado && !pausadaRef.current && !cancelado) {
          confirmarLectura();
          onLeidoRef.current(aceptado);
        }
        duracion = performance.now() - t0;
        d.ultimoMs = Math.round(duracion);
        d.tiempos = [...d.tiempos.slice(-19), duracion];
        d.momentos.push(performance.now());
        d.zona = `${usarMarco ? "marco" : "cuadro completo"}: ${Math.round(z.w)} × ${Math.round(z.h)} desde (${Math.round(z.x)}, ${Math.round(z.y)}) → ${rw} × ${rh}${girar ? ` · ${probados} ángulo${probados === 1 ? "" : "s"}` : ""}`;
        if (diagnostico) mostrarRecuadro(v, z);
      }
      if (!cancelado) temporizador = window.setTimeout(() => void analizar(lector), Math.max(10, PERIODO_MS - duracion));
    }

    async function arrancar() {
      onEstado?.("iniciando");
      if (diagnostico) reloj = window.setInterval(publicarDiagnostico, 500);
      if (!navigator.mediaDevices?.getUserMedia) {
        onEstado?.("sin-camara");
        return;
      }
      // El lector se prepara mientras se pide la cámara (el .wasm pesa ~1 MB).
      const lectorListo = crearLector();
      lectorListo.catch(() => undefined);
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
      // Enfoque automático continuo (15/12): en muchos Android, si no se pide, la cámara queda enfocada
      // lejos y la etiqueta a un palmo sale borrosa.
      if (track && cap.focusMode?.includes("continuous")) {
        await track.applyConstraints({ advanced: [{ focusMode: "continuous" } as Restriccion] }).catch(() => undefined);
      }
      d.enfoque = cap.focusMode?.join(", ") || "no informa";
      setLinterna(cap.torch ? false : null);
      setZoom(cap.zoom && cap.zoom.max >= 1.5 ? { max: cap.zoom.max, activo: false } : null);

      video.current.srcObject = flujo;
      await video.current.play().catch(() => undefined);
      setFase("lector");
      let lector: Lector;
      try {
        lector = await lectorListo;
      } catch (e) {
        // Sin lector (el .wasm no cargó): la cámara se ve, pero queda escribir el número.
        d.error = `No cargó el lector: ${e instanceof Error ? e.message : String(e)}`;
        setFase("sin-lector");
        onEstado?.("leyendo");
        return;
      }
      setFase("listo");
      onEstado?.("leyendo");
      inicio = Date.now();
      void analizar(lector);
    }

    void arrancar();
    return () => {
      cancelado = true;
      window.clearTimeout(temporizador);
      window.clearInterval(reloj);
      // Detener la cámara al salir de la pantalla (§10).
      flujo?.getTracks().forEach((t) => t.stop());
      pista.current = null;
    };
    // onEstado y onSegundos son estables (setState del padre); diagnostico no cambia en la pantalla.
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
        <div ref={marco} className={cn("relative h-[6.75rem] w-[10.625rem] transition-opacity", fase !== "listo" && "opacity-50")}>
          {(["top-0 left-0 border-t-4 border-l-4 rounded-tl-xl", "top-0 right-0 border-t-4 border-r-4 rounded-tr-xl", "bottom-0 left-0 border-b-4 border-l-4 rounded-bl-xl", "bottom-0 right-0 border-b-4 border-r-4 rounded-br-xl"] as const).map((c) => (
            <span key={c} className={cn("absolute size-7 border-blanco", c)} />
          ))}
          {/* La línea que corre aparece recién cuando de verdad está leyendo. */}
          {!pausada && fase === "listo" && <span className="absolute inset-x-3 top-1/2 h-0.5 animate-escaneo rounded-full bg-accion" />}
        </div>
      </div>
      {!pausada && (
        <div className="pointer-events-none absolute inset-x-0 top-[calc(50%+4.5rem)] flex justify-center px-5">
          <p role="status" aria-live="polite" className="flex min-h-12 items-center gap-2 rounded-full bg-tinta px-4 py-2 text-cuerpo font-bold text-blanco">
            {fase === "listo" ? (
              <>
                <span aria-hidden className="size-3 animate-pulse rounded-full bg-accion" />
                Buscando el código…
              </>
            ) : fase === "sin-lector" ? (
              "No se pudo preparar el lector: escribí el número"
            ) : (
              <>
                <LoaderCircle aria-hidden className="size-5 animate-spin" />
                {fase === "camara" ? "Abriendo la cámara…" : "Preparando el lector, un momento…"}
              </>
            )}
          </p>
        </div>
      )}
      {diagnostico && recuadro && (
        <div
          aria-hidden
          data-zona-analizada
          className="pointer-events-none absolute border-2 border-dashed border-accion"
          style={{ left: recuadro.left, top: recuadro.top, width: recuadro.width, height: recuadro.height }}
        />
      )}
      {diagnostico && diag && <PanelDiagnostico diag={diag} />}
      {/* Justo arriba del marco: contra el borde de arriba tapaban el título (celu de Rubén, 23/12). En pantallas bajas,
          al costado del marco y solo con el ícono. */}
      <div className="absolute inset-x-0 top-[calc(50%-7.75rem)] flex justify-center gap-3 [@media(max-height:680px)]:inset-x-auto [@media(max-height:680px)]:top-1/2 [@media(max-height:680px)]:right-2 [@media(max-height:680px)]:-translate-y-1/2 [@media(max-height:680px)]:flex-col">
        {linterna !== null && (
          <button
            type="button"
            onClick={alternarLinterna}
            aria-pressed={linterna}
            aria-label={linterna ? "Apagar la linterna" : "Prender la linterna"}
            className={cn(
              "flex size-14 items-center justify-center rounded-full",
              linterna ? "bg-tarjeta text-tinta" : "bg-tinta text-blanco",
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
              "flex min-h-14 min-w-14 items-center justify-center gap-1.5 rounded-full px-4 text-boton-s font-bold [@media(max-height:680px)]:px-0",
              zoom.activo ? "bg-tarjeta text-tinta" : "bg-tinta text-blanco",
            )}
          >
            <ZoomIn aria-hidden className="size-6" />
            <span className="[@media(max-height:680px)]:sr-only">Acercar</span>
          </button>
        )}
      </div>
    </div>
  );
}

/** Panel de /escanear?debug=1: texto que se puede copiar y mandar por WhatsApp. */
function PanelDiagnostico({ diag }: { diag: Diagnostico }) {
  const lineas = [
    `Detector: ${diag.detector}`,
    `Lector (.wasm): ${diag.wasm}`,
    `Video: ${diag.video}`,
    `Análisis por segundo: ${diag.porSegundo}`,
    `Tarda: ${diag.ultimoMs ?? "—"} ms (promedio ${diag.promedioMs ?? "—"} ms)`,
    `Zona: ${diag.zona}`,
    `Último resultado: ${diag.ultimo}`,
    `Último error: ${diag.error ?? "ninguno"}`,
    `Navegador: ${typeof navigator === "undefined" ? "" : navigator.userAgent}`,
  ];
  return (
    <section
      aria-label="Diagnóstico del escáner"
      className="absolute inset-x-2 bottom-2 z-10 max-h-[45%] overflow-y-auto rounded-tarjeta bg-tinta/90 p-3 text-secundario text-blanco"
    >
      <ul className="flex flex-col gap-0.5 [overflow-wrap:anywhere]">
        {lineas.map((l) => (
          <li key={l.slice(0, 12)}>{l}</li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => void navigator.clipboard?.writeText(lineas.join("\n"))}
        className="mt-2 min-h-12 rounded-full bg-blanco px-4 font-bold text-tinta"
      >
        Copiar el diagnóstico
      </button>
    </section>
  );
}
