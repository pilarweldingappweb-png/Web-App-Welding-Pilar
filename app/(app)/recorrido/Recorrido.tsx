"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Check, ChevronDown, EllipsisVertical, LoaderCircle, Navigation, Plus, Trash2, TriangleAlert, Undo2 } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, claseBoton, claseOpcion, ButtonLink } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { LeyendaMapa, MarcaMapa, TEXTO_ALQUILER, TEXTO_PRUEBA } from "@/components/ui/MarcaMapa";
import { MapView, type MapViewProps, type PuntoMapa } from "@/components/ui/MapView";
import { SearchInput } from "@/components/ui/SearchInput";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { mensajeDeError } from "@/lib/errores";
import { PILAR } from "@/lib/geo";
import { linkComoLlegar, linkGoogleMaps, moverParada, type ParadaRecorrido } from "@/lib/recorrido";
import { textoRuta } from "@/lib/ruta-auto";
import { supabaseNavegador } from "@/lib/supabase/navegador";

type ClienteOpcion = { id: string; nombre: string; direccion: string | null; tubos: number };

const plano = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export const EVENTO_AGREGAR = "recorrido:agregar-parada";

/**
 * El botón del encabezado se puede tocar antes de que la lista termine de cargar (19/12: el toque se perdía).
 * El pedido queda anotado hasta que el recorrido lo toma.
 */
let agregarPendiente = false;
export function tomarAgregarPendiente(): boolean {
  const habia = agregarPendiente;
  agregarPendiente = false;
  return habia;
}

/**
 * Botón del encabezado del Recorrido: abre "Agregar parada". Con borde (ui.png, regla 1, 21/12): la acción naranja
 * de la pantalla es "Cómo llegar" de la próxima parada.
 */
export function BotonAgregarParada() {
  return (
    <Button
      variante="outline"
      tamanio="M"
      icono={<Plus aria-hidden />}
      className="flex-auto whitespace-nowrap compu:flex-none"
      onClick={() => {
        agregarPendiente = true;
        window.dispatchEvent(new Event(EVENTO_AGREGAR));
      }}
    >
      Agregar parada
    </Button>
  );
}

/** Recorrido de hoy (§9.16): mapa con paradas numeradas, orden, Google Maps y "Agregar parada". */
export function Recorrido({
  paradas,
  clientes,
  llenos,
  abrirAgregar = false,
}: {
  paradas: ParadaRecorrido[];
  clientes: ClienteOpcion[];
  llenos: number;
  /** "Agregar parada" tocado desde la pestaña de clientes: se abre apenas se muestra el recorrido. */
  abrirAgregar?: boolean;
}) {
  const router = useRouter();
  const { mostrar } = useToast();
  // El "Listo" sale cuando la parada ya se ve en la lista, no antes (QA: salía 3 segundos antes).
  const [refrescando, empezarRefresco] = useTransition();
  const [agregando, setAgregando] = useState<string | null>(null);
  const avisoPendiente = useRef<string | null>(null);
  useEffect(() => {
    if (!refrescando && avisoPendiente.current) {
      mostrar(avisoPendiente.current);
      avisoPendiente.current = null;
    }
  }, [refrescando, mostrar]);
  function refrescar(texto: string) {
    avisoPendiente.current = texto;
    empezarRefresco(() => router.refresh());
  }
  const [orden, setOrden] = useState(() => paradas.map((p) => p.id));
  const [guardando, setGuardando] = useState(false);
  const [ruta, setRuta] = useState<Parameters<NonNullable<MapViewProps["onRuta"]>>[0]>(null);
  const [agregar, setAgregar] = useState(abrirAgregar);
  // El botón "Agregar parada" está en el encabezado (rediseño 18/12): avisa con un evento.
  useEffect(() => {
    const abrir = () => {
      tomarAgregarPendiente();
      setAgregar(true);
    };
    if (tomarAgregarPendiente()) queueMicrotask(abrir);
    window.addEventListener(EVENTO_AGREGAR, abrir);
    return () => window.removeEventListener(EVENTO_AGREGAR, abrir);
  }, []);
  const [opciones, setOpciones] = useState<ParadaRecorrido | null>(null);
  const tubosDe = new Map(clientes.map((c) => [c.id, c.tubos]));
  // Si cambian las paradas (se agregó una), se toma el orden nuevo del servidor.
  const [base, setBase] = useState(paradas);
  if (base !== paradas) {
    setBase(paradas);
    setOrden(paradas.map((p) => p.id));
  }
  const porId = new Map(paradas.map((p) => [p.id, p]));
  const lista = orden.flatMap((id) => (porId.get(id) ? [porId.get(id)!] : []));
  const pendientes = lista.filter((p) => !p.hecha);
  const hechas = lista.filter((p) => p.hecha);
  const proxima = pendientes[0] ?? null;
  // En el celu, la lista y abajo el mapa (19/12: sin la pestaña "Lista · Mapa", que quedaba debajo de las pestañas
  // de Mapa y recorrido); en la compu, lista a la izquierda y mapa a la derecha.
  const [marcando, setMarcando] = useState<string | null>(null);
  const google = linkGoogleMaps(lista);
  const conUbicacion = lista.filter((p) => p.lat != null && p.lng != null);
  const puntos: PuntoMapa[] = lista.flatMap((p, i) =>
    p.lat != null && p.lng != null ? [{ id: p.id, lat: p.lat, lng: p.lng, forma: p.pagaAlquiler ? ("cuadrado" as const) : ("circulo" as const), prueba: p.prueba, numero: i + 1, hecha: p.hecha, etiqueta: `${i + 1}. ${p.nombre}` }] : [],
  );

  async function marcarHecha(p: ParadaRecorrido) {
    setMarcando(p.id);
    try {
      const { error } = await supabaseNavegador().rpc("marcar_parada", { p_id: p.id, p_hecha: true });
      if (error) throw error;
      refrescar("Listo: parada hecha");
    } catch (e) {
      mostrar(mensajeDeError(e));
    } finally {
      setMarcando(null);
    }
  }

  async function mover(id: string, dir: -1 | 1) {
    // Se ordenan las pendientes; las hechas quedan al final.
    const ids = moverParada(
      pendientes.map((p) => p.id),
      id,
      dir,
    );
    const nuevo = [...ids, ...hechas.map((p) => p.id)];
    if (nuevo.join() === orden.join()) return;
    setOrden(nuevo);
    setGuardando(true);
    try {
      const { error } = await supabaseNavegador().rpc("ordenar_paradas", { p_ids: nuevo });
      if (error) throw error;
    } catch (e) {
      setOrden(orden);
      mostrar(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  }

  const fila = (p: ParadaRecorrido, i: number, total: number) => (
    // Subir y Bajar van abajo, a la derecha: al costado le sacaban tanto ancho al nombre que quedaba una
    // palabra por renglón (QA 14/12).
    <li key={p.id} className="flex flex-col gap-1 px-3 py-3">
      <div className="flex items-start gap-3">
        <span className={cn("cifra mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full text-cuerpo font-extrabold", p.hecha ? "bg-ok-bg text-ok-texto" : "bg-hover text-tinta")}>
          {p.hecha ? <Check aria-hidden className="size-5" /> : lista.indexOf(p) + 1}
        </span>
        {/* Tocar la parada abre sus opciones: hecha, cambiar cantidad o quitarla. */}
        <button type="button" onClick={() => setOpciones(p)} className="flex min-h-12 min-w-0 flex-1 items-center gap-1 rounded-boton-s text-left hover:bg-hover">
          {/* El nombre del botón contiene lo que se ve (WCAG 2.5.3); "Opciones de" queda para el lector. */}
          <span className="sr-only">Opciones de </span>
          <span className="min-w-0 flex-1">
            <span className={cn("flex items-start gap-x-2 text-cuerpo-l font-bold", p.hecha && "line-through")}>
              <MarcaMapa forma={p.pagaAlquiler ? "cuadrado" : "circulo"} prueba={p.prueba} className="mt-0.5" />
              <span className="min-w-0 [overflow-wrap:anywhere]">{p.nombre}</span>
            </span>
            {!p.hecha && (
              <span className="block text-secundario text-tinta-media">
                {TEXTO_ALQUILER[p.pagaAlquiler ? "cuadrado" : "circulo"]}
                {p.prueba && <span className={cn("font-bold", p.prueba === "vencida" ? "text-peligro-texto" : "text-alerta-texto")}> · {TEXTO_PRUEBA[p.prueba]}</span>}
              </span>
            )}
            {/* Qué hay que hacer en la parada, con las mismas palabras que "Agregar parada". */}
            <span className={cn("block text-cuerpo", p.hecha ? "text-tinta-media" : p.pedido ? "font-bold" : "text-tinta-media")}>
              {p.hecha ? "Hecha" : p.pedido ? textoPedido(p.pedido) : "Sin pedido: tocá para anotarlo"}
            </span>
            {(p.direccion || p.lat == null) && !p.hecha && (
              <span className="block text-secundario text-tinta-media">{[p.direccion, p.lat == null ? "sin ubicación" : null].filter(Boolean).join(" · ")}</span>
            )}
          </span>
          <EllipsisVertical aria-hidden className="size-5 shrink-0 self-center text-tinta-suave" />
        </button>
      </div>
      {!p.hecha && total > 1 && (
        <span className="flex justify-end gap-2">
          <button type="button" aria-label={`Subir ${p.nombre}`} disabled={i === 0 || guardando} onClick={() => void mover(p.id, -1)} className="flex size-12 items-center justify-center rounded-boton-s border border-divisor disabled:opacity-40">
            <ArrowUp aria-hidden className="size-5" />
          </button>
          <button type="button" aria-label={`Bajar ${p.nombre}`} disabled={i === total - 1 || guardando} onClick={() => void mover(p.id, 1)} className="flex size-12 items-center justify-center rounded-boton-s border border-divisor disabled:opacity-40">
            <ArrowDown aria-hidden className="size-5" />
          </button>
        </span>
      )}
    </li>
  );

  return (
    <div className="flex flex-col gap-4">
      {proxima ? (
        // Próxima parada (Circuit): qué hacer y cómo llegar, sin buscar en la lista.
        // Taller claro (04-recorrido): tarjeta con borde naranja de 2 px, chips de qué hacer y las dos acciones.
        <section aria-labelledby="proxima" className="flex flex-col gap-3 rounded-tarjeta border-2 border-accion bg-tarjeta p-4">
          <p id="proxima" className="text-cuerpo font-bold text-accion">
            Próxima parada · {lista.indexOf(proxima) + 1} de {lista.length}
          </p>
          <div className="flex items-start gap-3">
            <span className="cifra flex size-11 shrink-0 items-center justify-center rounded-full bg-accion text-h2 font-extrabold text-blanco">{lista.indexOf(proxima) + 1}</span>
            <div className="min-w-0">
              <p className="text-h2 [overflow-wrap:anywhere]">{proxima.nombre}</p>
              {proxima.direccion && <p className="text-cuerpo text-tinta-media">{proxima.direccion}</p>}
            </div>
          </div>
          <p
            className={cn(
              "self-start rounded-chip px-3 py-2 text-cuerpo font-bold",
              !proxima.pedido ? "bg-hover text-tinta-media" : proxima.pedido.tipo === "retiro" ? "bg-retiro-bg text-retiro" : "bg-ok-bg text-ok-texto",
            )}
          >
            {proxima.pedido ? textoPedido(proxima.pedido) : "Sin pedido anotado"}
          </p>
          {proxima.prueba && (
            <p className={cn("flex items-start gap-2 rounded-chip px-3 py-2 text-cuerpo", proxima.prueba === "vencida" ? "bg-peligro-bg text-peligro-texto" : "bg-alerta-bg text-alerta-texto")}>
              <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
              {TEXTO_PRUEBA[proxima.prueba]}
            </p>
          )}
          <a href={linkComoLlegar(proxima)} target="_blank" rel="noopener noreferrer" data-variant="primary" className={claseBoton({ tamanio: "L", ancho: true })}>
            <Navigation aria-hidden />
            <span>Cómo llegar</span>
          </a>
          <Button variante="outline" tamanio="L" ancho icono={<Check aria-hidden />} procesando={marcando === proxima.id} onClick={() => void marcarHecha(proxima)}>
            Marcar como hecha
          </Button>
        </section>
      ) : (
        lista.length > 0 && <EmptyState titulo="Hiciste todas las paradas" bajada="Si hace falta, agregá otra." />
      )}

      <div className="flex flex-col gap-4 compu:grid compu:grid-cols-2 compu:items-start">
        <div className="flex flex-col gap-4">
          {lista.length === 0 ? (
            <EmptyState titulo="Todavía no hay paradas" bajada="Agregá un pedido o sumá clientes desde Avisos." accion={<ButtonLink href="/avisos" variante="outline" tamanio="M">Ver avisos</ButtonLink>} />
          ) : (
            <>
              {pendientes.length > 0 && (
                <ol className="flex flex-col divide-y divide-divisor rounded-tarjeta border border-divisor bg-tarjeta" aria-label="Paradas que faltan" aria-busy={guardando}>
                  {pendientes.map((p, i) => fila(p, i, pendientes.length))}
                  {refrescando && agregando && (
                    <li className="flex items-center gap-3 px-3 py-3 text-cuerpo text-tinta-media" aria-live="polite">
                      <LoaderCircle aria-hidden className="size-6 shrink-0 animate-spin motion-reduce:animate-none" />
                      Agregando {agregando}…
                    </li>
                  )}
                </ol>
              )}
              {hechas.length > 0 && (
                <details className="group rounded-tarjeta border border-divisor bg-tarjeta">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 text-cuerpo-l font-bold">
                    Hechas ({hechas.length})
                    <ChevronDown aria-hidden className="size-5 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                  </summary>
                  <ol className="flex flex-col divide-y divide-divisor border-t border-divisor" aria-label="Paradas hechas">
                    {hechas.map((p, i) => fila(p, i, hechas.length))}
                  </ol>
                </details>
              )}
            </>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <MapView
            centro={conUbicacion[0] ? { lat: conUbicacion[0].lat!, lng: conUbicacion[0].lng! } : PILAR}
            zoom={13}
            puntos={puntos}
            verTodos
            lineaRecorrido
            onRuta={setRuta}
            className="h-[40dvh] min-h-60 w-full overflow-hidden rounded-tarjeta border border-divisor bg-mapa compu:h-[36rem]"
          />
          {ruta !== null && (
            <p aria-live="polite" className={cn("text-cuerpo", typeof ruta === "object" ? "font-bold" : "text-tinta-media")}>
              {ruta === "cargando"
                ? "Calculando el camino por las calles…"
                : ruta === "sin_ruta"
                  ? "No se pudo calcular el camino por las calles: la línea punteada une las paradas en orden."
                  : `En auto, siguiendo este orden: ${textoRuta(ruta.metros, ruta.segundos)} sin contar el tránsito.`}
            </p>
          )}
          <LeyendaMapa />
        </div>
      </div>

      {google && pendientes.length > 1 && (
        <a href={google} target="_blank" rel="noopener noreferrer" className={claseBoton({ variante: "outline", tamanio: "L", ancho: true })}>
          <Navigation aria-hidden />
          <span>Arrancar con Google Maps</span>
        </a>
      )}
      <OpcionesParada
        parada={opciones}
        tubos={opciones?.clienteId ? (tubosDe.get(opciones.clienteId) ?? 0) : 0}
        llenos={llenos}
        onCerrar={() => setOpciones(null)}
        onListo={(texto) => {
          setOpciones(null);
          setAgregando(null);
          refrescar(texto);
        }}
      />
      <AgregarParada
        abierto={agregar}
        // Un cliente que ya tiene parada pendiente hoy no se ofrece de nuevo; uno con la parada hecha sí (puede
        // hacer falta volver), pero al final y avisando que ya está en el recorrido (QA 14/12).
        clientes={clientes.filter((c) => !lista.some((p) => p.clienteId === c.id && !p.hecha))}
        yaHechos={new Set(lista.flatMap((p) => (p.hecha && p.clienteId ? [p.clienteId] : [])))}
        llenos={llenos}
        onCerrar={() => setAgregar(false)}
        onListo={(nombre) => {
          setAgregar(false);
          setAgregando(nombre);
          refrescar("Listo: parada agregada");
        }}
      />
    </div>
  );
}

const tubos = (n: number) => (n === 1 ? "1 tubo" : `${n} tubos`);

/** "Retirar 2 vacíos" / "Llevar 3 llenos": las mismas palabras que los botones de "Agregar parada". */
function textoPedido(p: NonNullable<ParadaRecorrido["pedido"]>): string {
  const que = p.tipo === "retiro" ? `Retirar ${p.cantidad} ${p.cantidad === 1 ? "vacío" : "vacíos"}` : `Llevar ${p.cantidad} ${p.cantidad === 1 ? "lleno" : "llenos"}`;
  return p.nota ? `${que} · ${p.nota}` : que;
}

/** Error de cantidad: no retirar más tubos de los que tiene el cliente, ni llevar más llenos de los que hay. */
function errorCantidad(texto: string, tipo: "entrega" | "retiro", tiene: number, llenos: number): string | null {
  const n = Number(texto);
  if (!texto || !Number.isInteger(n) || n < 1 || n > 99) return "Poné cuántos tubos, de 1 a 99.";
  if (tipo === "retiro" && tiene === 0) return "Este cliente no tiene tubos tuyos para retirar.";
  if (tipo === "retiro" && n > tiene) return `Tiene ${tubos(tiene)}: no podés retirar ${n}.`;
  if (tipo === "entrega" && llenos === 0) return "No tenés tubos llenos para llevar: en el galpón no hay ninguno con la prueba al día.";
  if (tipo === "entrega" && n > llenos) return `Tenés ${llenos === 1 ? "1 lleno" : `${llenos} llenos`} para llevar: no podés llevar ${n}.`;
  return null;
}

/** Solo números: "abc0" queda "0". */
const soloNumeros = (t: string) => t.replace(/\D/g, "").slice(0, 2);

/** Opciones de una parada: marcarla hecha, cambiar la cantidad del pedido o quitarla del recorrido. */
function OpcionesParada({
  parada,
  tubos: tiene,
  llenos,
  onCerrar,
  onListo,
}: {
  parada: ParadaRecorrido | null;
  tubos: number;
  llenos: number;
  onCerrar: () => void;
  onListo: (texto: string) => void;
}) {
  const [cantidad, setCantidad] = useState("");
  // Parada sin pedido (sumada desde Avisos): se puede anotar qué hacer.
  const [tipoNuevo, setTipoNuevo] = useState<"entrega" | "retiro">("retiro");
  const [base, setBase] = useState<ParadaRecorrido | null>(null);
  const [errorCant, setErrorCant] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [procesando, setProcesando] = useState<"hecha" | "cantidad" | "quitar" | null>(null);
  const [confirmarQuitar, setConfirmarQuitar] = useState(false);
  if (parada !== base) {
    setBase(parada);
    setCantidad(parada?.pedido ? String(parada.pedido.cantidad) : "1");
    setTipoNuevo("retiro");
    setErrorCant(null);
    setError(null);
  }
  if (!parada) return null;

  async function correr(tipo: "hecha" | "cantidad" | "quitar", hacer: () => PromiseLike<{ error: unknown }>, texto: string) {
    setError(null);
    setProcesando(tipo);
    try {
      const { error: e } = await hacer();
      if (e) throw e;
      onListo(texto);
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setProcesando(null);
      setConfirmarQuitar(false);
    }
  }

  const p = parada;
  const sb = supabaseNavegador();
  return (
    <>
      <BottomSheet abierto onCerrar={onCerrar} titulo={p.nombre}>
        <div className="flex flex-col gap-4">
          <Button
            variante="outline"
            tamanio="L"
            ancho
            icono={p.hecha ? <Undo2 aria-hidden /> : <Check aria-hidden />}
            procesando={procesando === "hecha"}
            onClick={() => void correr("hecha", () => sb.rpc("marcar_parada", { p_id: p.id, p_hecha: !p.hecha }), p.hecha ? "Listo: la parada vuelve a estar pendiente" : "Listo: parada hecha")}
          >
            {p.hecha ? "Volver a pendiente" : "Marcar como hecha"}
          </Button>
          {p.pedido && !p.hecha && (
            <form
              noValidate
              className="flex flex-col gap-2.5"
              onSubmit={(ev) => {
                ev.preventDefault();
                const pedido = p.pedido!;
                const e = errorCantidad(cantidad, pedido.tipo, tiene, llenos);
                setErrorCant(e);
                if (e) return;
                void correr("cantidad", () => sb.from("pedidos").update({ cantidad: Number(cantidad) }).eq("id", pedido.id), "Listo: cantidad cambiada");
              }}
            >
              <Campo
                etiqueta={p.pedido.tipo === "retiro" ? "¿Cuántos tubos retirás?" : "¿Cuántos tubos llevás?"}
                inputMode="numeric"
                pattern="[0-9]*"
                value={cantidad}
                error={errorCant ?? undefined}
                ayuda={p.pedido.tipo === "retiro" ? `Tiene ${tubos(tiene)}.` : `Tenés ${llenos === 1 ? "1 lleno" : `${llenos} llenos`} para llevar.`}
                onChange={(e) => {
                  setCantidad(soloNumeros(e.target.value));
                  setErrorCant(null);
                }}
              />
              <Button type="submit" variante="outline" tamanio="M" ancho procesando={procesando === "cantidad"}>
                Guardar cantidad
              </Button>
            </form>
          )}
          {!p.pedido && !p.hecha && p.clienteId && (
            <form
              noValidate
              aria-label="Qué hay que hacer"
              className="flex flex-col gap-2.5"
              onSubmit={(ev) => {
                ev.preventDefault();
                const e = errorCantidad(cantidad, tipoNuevo, tiene, llenos);
                setErrorCant(e);
                if (e) return;
                const clienteId = p.clienteId!;
                void correr(
                  "cantidad",
                  async () => {
                    const { data, error: e1 } = await sb.from("pedidos").insert({ cliente_id: clienteId, tipo: tipoNuevo, cantidad: Number(cantidad) }).select("id").single();
                    if (e1) return { error: e1 };
                    return sb.rpc("sumar_parada", { p_cliente: clienteId, p_pedido: data.id });
                  },
                  "Listo: pedido anotado",
                );
              }}
            >
              <p className="text-cuerpo font-bold">¿Qué hay que hacer?</p>
              <TipoPedido valor={tipoNuevo} onCambiar={(v) => { setTipoNuevo(v); setErrorCant(null); }} />
              <Campo
                etiqueta="¿Cuántos tubos?"
                inputMode="numeric"
                pattern="[0-9]*"
                value={cantidad}
                error={errorCant ?? undefined}
                ayuda={tipoNuevo === "retiro" ? `Tiene ${tubos(tiene)}.` : `Tenés ${llenos === 1 ? "1 lleno" : `${llenos} llenos`} para llevar.`}
                onChange={(e) => {
                  setCantidad(soloNumeros(e.target.value));
                  setErrorCant(null);
                }}
              />
              <Button type="submit" variante="outline" tamanio="M" ancho procesando={procesando === "cantidad"}>
                Anotar
              </Button>
            </form>
          )}
          <Button variante="outline" tamanio="L" ancho icono={<Trash2 aria-hidden />} className="text-peligro-texto" onClick={() => setConfirmarQuitar(true)}>
            Quitar del recorrido
          </Button>
          {error && (
            <p role="alert" className="text-cuerpo font-bold text-peligro-texto">
              {error}
            </p>
          )}
        </div>
      </BottomSheet>
      <ConfirmDialog
        abierto={confirmarQuitar}
        titulo="¿Quitás esta parada?"
        mensaje={p.pedido ? "Se borra del recorrido de hoy junto con el pedido por teléfono." : "Se borra del recorrido de hoy."}
        textoConfirmar="Quitar"
        procesando={procesando === "quitar"}
        onCancelar={() => setConfirmarQuitar(false)}
        onConfirmar={() => void correr("quitar", () => sb.rpc("quitar_parada", { p_id: p.id }), "Listo: parada quitada")}
      />
    </>
  );
}

/** "Agregar parada" (prueba 8.9): un pedido que llegó por teléfono. */
function AgregarParada({
  abierto,
  clientes,
  yaHechos,
  llenos,
  onCerrar,
  onListo,
}: {
  abierto: boolean;
  clientes: ClienteOpcion[];
  yaHechos: Set<string>;
  llenos: number;
  onCerrar: () => void;
  onListo: (nombre: string) => void;
}) {
  const [buscar, setBuscar] = useState("");
  const [cliente, setCliente] = useState<ClienteOpcion | null>(null);
  const [tipo, setTipo] = useState<"entrega" | "retiro">("retiro");
  const [cantidad, setCantidad] = useState("1");
  const [nota, setNota] = useState("");
  // Cada error al lado de su campo (como en Cliente nuevo); el de la base, junto al botón.
  const [errorCliente, setErrorCliente] = useState<string | null>(null);
  const [errorCant, setErrorCant] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);
  const refCliente = useRef<HTMLDivElement>(null);
  const refCantidad = useRef<HTMLDivElement>(null);
  const t = plano(buscar.trim());
  const opciones = (t ? clientes.filter((c) => plano(c.nombre).includes(t) || plano(c.direccion ?? "").includes(t)) : clientes)
    .toSorted((a, b) => Number(yaHechos.has(a.id)) - Number(yaHechos.has(b.id)))
    .slice(0, 6);

  function elegir(c: ClienteOpcion) {
    setCliente(c);
    setErrorCliente(null);
    setErrorCant(null);
  }

  async function guardar() {
    const eCliente = cliente ? null : "Elegí el cliente.";
    const eCant = cliente ? errorCantidad(cantidad, tipo, cliente.tubos, llenos) : null;
    setErrorCliente(eCliente);
    setErrorCant(eCant);
    setError(null);
    // Que el error quede a la vista aunque estés abajo de todo.
    if (eCliente) return refCliente.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    if (eCant) return refCantidad.current?.querySelector("input")?.focus();
    setProcesando(true);
    try {
      const sb = supabaseNavegador();
      const { data: pedido, error: e1 } = await sb.from("pedidos").insert({ cliente_id: cliente!.id, tipo, cantidad: Number(cantidad), nota: nota.trim() || null }).select("id").single();
      if (e1) throw e1;
      const { error: e2 } = await sb.rpc("sumar_parada", { p_cliente: cliente!.id, p_pedido: pedido.id });
      if (e2) throw e2;
      const nombre = cliente!.nombre;
      setCliente(null);
      setBuscar("");
      setNota("");
      setCantidad("1");
      onListo(nombre);
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setProcesando(false);
    }
  }

  return (
    <BottomSheet abierto={abierto} onCerrar={onCerrar} titulo="Agregar parada">
      <div className="flex flex-col gap-4">
        <div ref={refCliente} className="flex flex-col gap-2">
          {cliente ? (
            <div className="flex items-center justify-between gap-3 rounded-boton-m border border-borde bg-papel px-4 py-3">
              <span className="min-w-0">
                <span className="block text-cuerpo-l font-bold [overflow-wrap:anywhere]">{cliente.nombre}</span>
                <span className="block text-secundario text-tinta-media">{cliente.tubos === 0 ? "No tiene tubos tuyos" : `Tiene ${cliente.tubos === 1 ? "1 tubo" : `${cliente.tubos} tubos`}`}</span>
              </span>
              <button type="button" onClick={() => setCliente(null)} className="min-h-12 shrink-0 text-cuerpo font-bold underline">
                Cambiar
              </button>
            </div>
          ) : (
            <>
              <SearchInput
                etiqueta="¿Qué cliente?"
                placeholder="Nombre o dirección"
                value={buscar}
                onChange={(e) => setBuscar(e.target.value)}
                aria-invalid={errorCliente ? true : undefined}
                aria-describedby={errorCliente ? "error-cliente-parada" : undefined}
                className={cn(errorCliente && "[&_input]:border-peligro")}
              />
              <ul className="flex flex-col gap-1.5">
                {opciones.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => elegir(c)} className="flex min-h-12 w-full flex-col items-start rounded-boton-s px-3 py-2 text-left hover:bg-hover">
                      <span className="text-cuerpo font-bold">{c.nombre}</span>
                      {c.direccion && <span className="text-secundario text-tinta-media">{c.direccion}</span>}
                      {yaHechos.has(c.id) && <span className="text-secundario font-bold text-alerta-texto">Ya está en el recorrido de hoy (hecha)</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {errorCliente && (
            <p id="error-cliente-parada" role="alert" className="text-secundario font-bold text-peligro-texto">
              {errorCliente}
            </p>
          )}
        </div>
        <TipoPedido
          valor={tipo}
          onCambiar={(v) => {
            setTipo(v);
            setErrorCant(null);
          }}
        />
        <div ref={refCantidad}>
          <Campo
            etiqueta="¿Cuántos tubos?"
            inputMode="numeric"
            pattern="[0-9]*"
            value={cantidad}
            error={errorCant ?? undefined}
            ayuda={tipo === "entrega" ? `Tenés ${llenos === 1 ? "1 lleno" : `${llenos} llenos`} para llevar.` : undefined}
            onChange={(e) => {
              setCantidad(soloNumeros(e.target.value));
              setErrorCant(null);
            }}
          />
        </div>
        <Campo etiqueta="Nota (opcional)" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Por ejemplo: después de las 10" />
        {error && (
          <p role="alert" className="text-cuerpo font-bold text-peligro-texto">
            {error}
          </p>
        )}
        <Button tamanio="L" ancho procesando={procesando} onClick={() => void guardar()}>
          Sumar al recorrido
        </Button>
      </div>
    </BottomSheet>
  );
}

/** "Retirar vacíos" o "Llevar llenos". */
function TipoPedido({ valor, onCambiar }: { valor: "entrega" | "retiro"; onCambiar: (v: "entrega" | "retiro") => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {(["retiro", "entrega"] as const).map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={valor === v}
          onClick={() => onCambiar(v)}
          className={claseOpcion(valor === v)}
        >
          {v === "retiro" ? "Retirar vacíos" : "Llevar llenos"}
        </button>
      ))}
    </div>
  );
}
