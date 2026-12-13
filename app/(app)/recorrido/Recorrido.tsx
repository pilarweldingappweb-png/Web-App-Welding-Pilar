"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Navigation, Plus } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, claseBoton } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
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

type ClienteOpcion = { id: string; nombre: string; direccion: string | null };

const plano = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Recorrido de hoy (§9.16): mapa con paradas numeradas, orden, Google Maps y "Agregar parada". */
export function Recorrido({ paradas, clientes }: { paradas: ParadaRecorrido[]; clientes: ClienteOpcion[] }) {
  const router = useRouter();
  const { mostrar } = useToast();
  const [orden, setOrden] = useState(() => paradas.map((p) => p.id));
  const [guardando, setGuardando] = useState(false);
  const [agregar, setAgregar] = useState(false);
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

/** "Agregar parada" (prueba 8.9): un pedido que llegó por teléfono. */
function AgregarParada({ abierto, clientes, onCerrar, onListo }: { abierto: boolean; clientes: ClienteOpcion[]; onCerrar: () => void; onListo: () => void }) {
  const [buscar, setBuscar] = useState("");
  const [cliente, setCliente] = useState<ClienteOpcion | null>(null);
  const [tipo, setTipo] = useState<"entrega" | "retiro">("retiro");
  const [cantidad, setCantidad] = useState("1");
  const [nota, setNota] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);
  const t = plano(buscar.trim());
  const opciones = (t ? clientes.filter((c) => plano(c.nombre).includes(t) || plano(c.direccion ?? "").includes(t)) : clientes).slice(0, 6);

  async function guardar() {
    if (!cliente) return setError("Elegí el cliente.");
    const n = Number(cantidad);
    if (!Number.isInteger(n) || n < 1 || n > 99) return setError("Poné cuántos tubos (de 1 a 99).");
    setError(null);
    setProcesando(true);
    try {
      const sb = supabaseNavegador();
      const { data: pedido, error: e1 } = await sb.from("pedidos").insert({ cliente_id: cliente.id, tipo, cantidad: n, nota: nota.trim() || null }).select("id").single();
      if (e1) throw e1;
      const { error: e2 } = await sb.rpc("sumar_parada", { p_cliente: cliente.id, p_pedido: pedido.id });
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
        {error && (
          <p role="alert" className="text-cuerpo font-bold text-peligro-texto">
            {error}
          </p>
        )}
        {cliente ? (
          <div className="flex items-center justify-between gap-3 rounded-boton-m border-[1.5px] border-tinta px-4 py-3">
            <span className="text-cuerpo-l font-bold">{cliente.nombre}</span>
            <button type="button" onClick={() => setCliente(null)} className="min-h-12 text-cuerpo font-bold underline">
              Cambiar
            </button>
          </div>
        ) : (
          <>
            <SearchInput etiqueta="¿Qué cliente?" placeholder="Nombre o dirección" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
            <ul className="flex flex-col gap-1.5">
              {opciones.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => setCliente(c)} className="flex min-h-12 w-full flex-col items-start rounded-boton-s px-3 py-2 text-left hover:bg-hover">
                    <span className="text-cuerpo font-bold">{c.nombre}</span>
                    {c.direccion && <span className="text-secundario text-tinta-media">{c.direccion}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="grid grid-cols-2 gap-2.5">
          {(["retiro", "entrega"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={tipo === v}
              onClick={() => setTipo(v)}
              className={cn("min-h-14 rounded-boton-m border-[1.5px] px-3 text-boton-s font-bold", tipo === v ? "border-tinta bg-tinta text-tarjeta" : "border-borde bg-tarjeta text-tinta hover:bg-hover")}
            >
              {v === "retiro" ? "Retirar vacíos" : "Llevar llenos"}
            </button>
          ))}
        </div>
        <Campo etiqueta="¿Cuántos tubos?" inputMode="numeric" value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
        <Campo etiqueta="Nota (opcional)" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Por ejemplo: después de las 10" />
        <Button tamanio="L" ancho procesando={procesando} onClick={() => void guardar()}>
          Sumar al recorrido
        </Button>
      </div>
    </BottomSheet>
  );
}
