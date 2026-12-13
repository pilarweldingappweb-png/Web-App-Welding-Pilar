"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Check, EllipsisVertical, Navigation, Plus, Trash2, Undo2 } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, claseBoton } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { LeyendaMapa, MarcaMapa, TEXTO_ALQUILER, TEXTO_PRUEBA } from "@/components/ui/MarcaMapa";
import { MapView, type PuntoMapa } from "@/components/ui/MapView";
import { SearchInput } from "@/components/ui/SearchInput";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { mensajeDeError } from "@/lib/errores";
import { PILAR } from "@/lib/geo";
import { linkGoogleMaps, moverParada, type ParadaRecorrido } from "@/lib/recorrido";
import { supabaseNavegador } from "@/lib/supabase/navegador";

type ClienteOpcion = { id: string; nombre: string; direccion: string | null; tubos: number };

const plano = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Recorrido de hoy (§9.16): mapa con paradas numeradas, orden, Google Maps y "Agregar parada". */
export function Recorrido({ paradas, clientes }: { paradas: ParadaRecorrido[]; clientes: ClienteOpcion[] }) {
  const router = useRouter();
  const { mostrar } = useToast();
  const [orden, setOrden] = useState(() => paradas.map((p) => p.id));
  const [guardando, setGuardando] = useState(false);
  const [agregar, setAgregar] = useState(false);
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
  const google = linkGoogleMaps(lista);
  const conUbicacion = lista.filter((p) => p.lat != null && p.lng != null);
  const puntos: PuntoMapa[] = lista.flatMap((p, i) =>
    p.lat != null && p.lng != null ? [{ id: p.id, lat: p.lat, lng: p.lng, forma: p.pagaAlquiler ? ("cuadrado" as const) : ("circulo" as const), prueba: p.prueba, numero: i + 1, hecha: p.hecha, etiqueta: `${i + 1}. ${p.nombre}` }] : [],
  );

  async function mover(id: string, dir: -1 | 1) {
    const nuevo = moverParada(orden, id, dir);
    if (nuevo === orden) return;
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

  return (
    <div className="flex flex-col gap-4">
      <MapView
        centro={conUbicacion[0] ? { lat: conUbicacion[0].lat!, lng: conUbicacion[0].lng! } : PILAR}
        zoom={13}
        puntos={puntos}
        verTodos
        lineaRecorrido
        className="h-[40dvh] min-h-60 w-full overflow-hidden rounded-tarjeta border-[1.5px] border-borde bg-mapa compu:h-96"
      />
      <LeyendaMapa />

      {lista.length === 0 ? (
        <EmptyState titulo="Todavía no hay paradas" bajada="Agregá un pedido o sumá clientes desde Avisos." />
      ) : (
        <ol className="flex flex-col divide-y divide-divisor rounded-tarjeta border-[1.5px] border-borde bg-tarjeta" aria-label="Paradas" aria-busy={guardando}>
          {lista.map((p, i) => (
            <li key={p.id} className={cn("flex items-center gap-3 px-3 py-3", p.hecha && "opacity-70")}>
              <span className="cifra flex size-9 shrink-0 items-center justify-center rounded-full bg-accion text-cuerpo font-extrabold text-blanco">{i + 1}</span>
              {/* Tocar la parada abre sus opciones: hecha, cambiar cantidad o quitarla. */}
              <button type="button" aria-label={`Opciones de ${p.nombre}`} onClick={() => setOpciones(p)} className="flex min-w-0 flex-1 items-center gap-1 rounded-boton-s text-left hover:bg-hover">
              <span className="min-w-0 flex-1">
                <span className={cn("flex items-start gap-x-2 text-cuerpo-l font-bold", p.hecha && "line-through")}>
                  <MarcaMapa forma={p.pagaAlquiler ? "cuadrado" : "circulo"} prueba={p.prueba} className="mt-0.5" />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{p.nombre}</span>
                </span>
                <span className="block text-secundario text-tinta-media">
                  {TEXTO_ALQUILER[p.pagaAlquiler ? "cuadrado" : "circulo"]}
                  {p.prueba && <span className={cn("font-bold", p.prueba === "vencida" ? "text-peligro-texto" : "text-alerta-texto")}> · {TEXTO_PRUEBA[p.prueba]}</span>}
                </span>
                <span className="block text-secundario text-tinta-media">
                  {p.hecha ? "Hecha" : p.pedido ? `${p.pedido.tipo === "retiro" ? "Retirar" : "Entregar"} ${p.pedido.cantidad}${p.pedido.nota ? ` · ${p.pedido.nota}` : ""}` : (p.direccion ?? "")}
                  {p.lat == null && !p.hecha ? " · sin ubicación" : ""}
                </span>
              </span>
              <EllipsisVertical aria-hidden className="size-5 shrink-0 text-tinta-suave" />
              </button>
              <span className="flex shrink-0 gap-1">
                <button type="button" aria-label={`Subir ${p.nombre}`} disabled={i === 0 || guardando} onClick={() => void mover(p.id, -1)} className="flex size-12 items-center justify-center rounded-boton-s border-[1.5px] border-borde disabled:opacity-40">
                  <ArrowUp aria-hidden className="size-5" />
                </button>
                <button type="button" aria-label={`Bajar ${p.nombre}`} disabled={i === lista.length - 1 || guardando} onClick={() => void mover(p.id, 1)} className="flex size-12 items-center justify-center rounded-boton-s border-[1.5px] border-borde disabled:opacity-40">
                  <ArrowDown aria-hidden className="size-5" />
                </button>
              </span>
            </li>
          ))}
        </ol>
      )}

      {google && (
        <a href={google} target="_blank" rel="noopener noreferrer" className={claseBoton({ tamanio: "L", ancho: true })}>
          <Navigation aria-hidden />
          <span>Arrancar con Google Maps</span>
        </a>
      )}
      <Button variante="outline" tamanio="M" ancho icono={<Plus aria-hidden />} onClick={() => setAgregar(true)}>
        Agregar parada
      </Button>
      <OpcionesParada
        parada={opciones}
        tubos={opciones?.clienteId ? (tubosDe.get(opciones.clienteId) ?? 0) : 0}
        onCerrar={() => setOpciones(null)}
        onListo={(texto) => {
          setOpciones(null);
          mostrar(texto);
          router.refresh();
        }}
      />
      <AgregarParada
        abierto={agregar}
        clientes={clientes}
        onCerrar={() => setAgregar(false)}
        onListo={() => {
          setAgregar(false);
          mostrar("Listo: parada agregada");
          router.refresh();
        }}
      />
    </div>
  );
}

/** Error de cantidad de un retiro: no más tubos de los que tiene el cliente. */
function errorCantidad(texto: string, tipo: "entrega" | "retiro", tubos: number): string | null {
  const n = Number(texto);
  if (!texto || !Number.isInteger(n) || n < 1 || n > 99) return "Poné cuántos tubos, de 1 a 99.";
  if (tipo === "retiro" && tubos === 0) return "Este cliente no tiene tubos tuyos para retirar.";
  if (tipo === "retiro" && n > tubos) return `Tiene ${tubos === 1 ? "1 tubo" : `${tubos} tubos`}: no podés retirar ${n}.`;
  return null;
}

/** Solo números: "abc0" queda "0". */
const soloNumeros = (t: string) => t.replace(/\D/g, "").slice(0, 2);

/** Opciones de una parada: marcarla hecha, cambiar la cantidad del pedido o quitarla del recorrido. */
function OpcionesParada({ parada, tubos, onCerrar, onListo }: { parada: ParadaRecorrido | null; tubos: number; onCerrar: () => void; onListo: (texto: string) => void }) {
  const [cantidad, setCantidad] = useState("");
  const [base, setBase] = useState<ParadaRecorrido | null>(null);
  const [errorCant, setErrorCant] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [procesando, setProcesando] = useState<"hecha" | "cantidad" | "quitar" | null>(null);
  const [confirmarQuitar, setConfirmarQuitar] = useState(false);
  if (parada !== base) {
    setBase(parada);
    setCantidad(parada?.pedido ? String(parada.pedido.cantidad) : "");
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
                const e = errorCantidad(cantidad, pedido.tipo, tubos);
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
                ayuda={p.pedido.tipo === "retiro" ? `Tiene ${tubos === 1 ? "1 tubo" : `${tubos} tubos`}.` : undefined}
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
function AgregarParada({ abierto, clientes, onCerrar, onListo }: { abierto: boolean; clientes: ClienteOpcion[]; onCerrar: () => void; onListo: () => void }) {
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
  const opciones = (t ? clientes.filter((c) => plano(c.nombre).includes(t) || plano(c.direccion ?? "").includes(t)) : clientes).slice(0, 6);

  function elegir(c: ClienteOpcion) {
    setCliente(c);
    setErrorCliente(null);
    setErrorCant(null);
  }

  async function guardar() {
    const eCliente = cliente ? null : "Elegí el cliente.";
    const eCant = cliente ? errorCantidad(cantidad, tipo, cliente.tubos) : null;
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
      setCliente(null);
      setBuscar("");
      setNota("");
      setCantidad("1");
      onListo();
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
            <div className="flex items-center justify-between gap-3 rounded-boton-m border-[1.5px] border-tinta px-4 py-3">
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
        <div className="grid grid-cols-2 gap-2.5">
          {(["retiro", "entrega"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={tipo === v}
              onClick={() => {
                setTipo(v);
                setErrorCant(null);
              }}
              className={cn("min-h-14 rounded-boton-m border-[1.5px] px-3 text-boton-s font-bold", tipo === v ? "border-tinta bg-tinta text-tarjeta" : "border-borde bg-tarjeta text-tinta hover:bg-hover")}
            >
              {v === "retiro" ? "Retirar vacíos" : "Llevar llenos"}
            </button>
          ))}
        </div>
        <div ref={refCantidad}>
          <Campo
            etiqueta="¿Cuántos tubos?"
            inputMode="numeric"
            pattern="[0-9]*"
            value={cantidad}
            error={errorCant ?? undefined}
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
