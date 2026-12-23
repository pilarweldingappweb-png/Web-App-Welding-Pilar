"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, LocateFixed, MapPinOff, Plus } from "lucide-react";
import { useMovimiento } from "@/components/features/movimientos/useMovimiento";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ListGroup, ListRow } from "@/components/ui/ListRow";
import { MapView } from "@/components/ui/MapView";
import { SearchInput } from "@/components/ui/SearchInput";
import { Skeleton } from "@/components/ui/Skeleton";
import { dentroDeArgentina, direccionDesdeGps } from "@/lib/direccion";
import { mensajeDeError } from "@/lib/errores";
import { PILAR, sugerirClientes } from "@/lib/geo";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { obtenerPosicion, type Posicion } from "@/lib/ubicacion";

export type ClienteOpcion = {
  id: string;
  nombre: string;
  direccion: string | null;
  lat: number | null;
  lng: number | null;
  tubos: number;
};

type Props = {
  tubo: { id: string; codigo: string; clienteId: string | null };
  accion: "entrega" | "retiro";
  clientes: ClienteOpcion[];
  esDuenio: boolean;
  /** Cliente recién creado o elegido antes. */
  preelegido: string | null;
  /** "Lo retiro lleno": el cliente lo devuelve sin usar. */
  lleno?: boolean;
};

const CLAVE_RECIENTES = "wp-clientes-recientes";


function leerRecientes(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CLAVE_RECIENTES) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function guardarReciente(id: string) {
  const lista = [id, ...leerRecientes().filter((x) => x !== id)].slice(0, 5);
  localStorage.setItem(CLAVE_RECIENTES, JSON.stringify(lista));
}

/**
 * ¿Dónde lo dejás? (§9.6): ubicación, sugerencia del cliente más cercano (150 m) y buscador.
 * Al elegir se abre la visita y se registra el movimiento en el acto (§8.7.1).
 */
export function ElegirCliente({ tubo, accion, clientes, esDuenio, preelegido, lleno = false }: Props) {
  const router = useRouter();
  const { registrar, procesando } = useMovimiento();
  const [posicion, setPosicion] = useState<Posicion | null | undefined>(undefined);
  const [busqueda, setBusqueda] = useState("");
  const [recientes, setRecientes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [eligiendo, setEligiendo] = useState<string | null>(null);
  const [confirmacion, setConfirmacion] = useState<{ cliente: string; detalle: string } | null>(null);
  // Una sola visita por intento aunque se reintente (doble toque o sin señal).
  const visitaAbierta = useRef<{ cliente: string; visita: string } | null>(null);

  useEffect(() => {
    let vivo = true;
    void obtenerPosicion().then((p) => vivo && setPosicion(p));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecientes(leerRecientes());
    return () => {
      vivo = false;
    };
  }, []);

  const porId = useMemo(() => new Map(clientes.map((c) => [c.id, c])), [clientes]);

  const sugeridos = useMemo(() => {
    const fijo = preelegido ?? (accion === "retiro" ? tubo.clienteId : null);
    if (fijo && porId.has(fijo)) return [porId.get(fijo)!];
    return posicion ? sugerirClientes(posicion, clientes) : [];
  }, [preelegido, accion, tubo.clienteId, porId, posicion, clientes]);

  const filtrados = useMemo(() => {
    const t = busqueda.trim().toLowerCase();
    if (!t) {
      const vistos = recientes.flatMap((id) => (porId.has(id) ? [porId.get(id)!] : []));
      // Sin recientes (primera vez en este equipo): los que tienen tubos tuyos, así la lista no arranca vacía.
      return vistos.length ? vistos : clientes.filter((c) => c.tubos > 0).slice(0, 8);
    }
    return clientes.filter((c) => c.nombre.toLowerCase().includes(t) || (c.direccion ?? "").toLowerCase().includes(t)).slice(0, 12);
  }, [busqueda, recientes, porId, clientes]);

  async function elegir(clienteId: string, confirmado = false) {
    setError(null);
    setEligiendo(clienteId);
    try {
      const supabase = supabaseNavegador();
      let visita = visitaAbierta.current?.cliente === clienteId ? visitaAbierta.current.visita : null;
      if (!visita) {
        const { data, error: e } = await supabase.rpc("abrir_visita", {
          p_cliente: clienteId,
          p_lat: posicion?.lat,
          p_lng: posicion?.lng,
          p_precision: posicion?.precision,
        });
        if (e) throw e;
        visita = String(data);
        visitaAbierta.current = { cliente: clienteId, visita };
      }
      const r = await registrar({ tubo: tubo.id, tipo: accion, cliente: clienteId, visita, posicion, lleno }, confirmado);
      if (!r.ok) {
        if (r.codigo === "requiere_confirmacion" && "detalle" in r) {
          setConfirmacion({ cliente: clienteId, detalle: r.detalle });
          return;
        }
        setError("mensaje" in r ? r.mensaje : mensajeDeError(r));
        return;
      }
      guardarReciente(clienteId);
      // Cliente sin dirección (el "cliente rápido"): se completa con la de esta entrega, sin esperar.
      // La ubicación ya la guarda la base en la primera entrega (registrar_movimiento).
      const elegido = porId.get(clienteId);
      if (esDuenio && accion === "entrega" && posicion && dentroDeArgentina(posicion.lat, posicion.lng) && elegido && !elegido.direccion) {
        void direccionDesdeGps(posicion.lat, posicion.lng).then((direccion) =>
          direccion
            ? supabase.from("clientes").update({ direccion }).eq("id", clienteId).is("direccion", null).then(() => undefined, () => undefined)
            : undefined,
        );
      }
      router.replace(`/escanear?visita=${visita}&listo=${tubo.id}`);
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setEligiendo(null);
    }
  }

  function reintentarUbicacion() {
    setPosicion(undefined);
    void obtenerPosicion().then(setPosicion);
  }

  const ocupado = procesando || eligiendo !== null;
  const volverAca = `/visita/cliente?tubo=${tubo.id}&accion=${accion}${lleno ? "&lleno=1" : ""}`;
  const principal = sugeridos[0];

  return (
    // Compu: ubicación a la izquierda y buscador a la derecha (19/12: antes media pantalla vacía).
    <div className="flujo-ancho flex flex-col gap-5 compu:grid compu:grid-cols-2 compu:items-start compu:gap-x-10 compu:gap-y-6">
      <h1 className="text-display compu:col-span-2 compu:text-h1-compu">{accion === "retiro" ? "¿De dónde lo retirás?" : "¿Dónde lo dejás?"}</h1>

      {error && (
        <div role="alert" className="compu:col-span-2">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}

      <Card sinPadding className="overflow-hidden">
        {/* Sin ubicación y sin un cliente ubicado para mostrar, no va el mapa: una plaza cualquiera hacía creer
            que el celu sabía dónde estaba (auditoría UX 20/12). */}
        {(posicion !== null || (principal?.lat != null && principal.lng != null)) && (
          <div className="h-36 w-full bg-mapa compu:h-72">
            {posicion === undefined ? (
              <Skeleton className="size-full rounded-none" />
            ) : (
              <MapView
                estatico
                zoom={17}
                centro={posicion ?? (principal?.lat != null && principal.lng != null ? { lat: principal.lat, lng: principal.lng } : PILAR)}
                precisionM={posicion?.precision}
                puntos={[
                  ...(posicion ? [{ id: "yo", lat: posicion.lat, lng: posicion.lng, forma: "yo" as const, etiqueta: "Vos estás acá" }] : []),
                  ...sugeridos.flatMap((c) =>
                    c.lat != null && c.lng != null ? [{ id: c.id, lat: c.lat, lng: c.lng, forma: "neutro" as const, etiqueta: c.nombre }] : [],
                  ),
                ]}
                className="size-full"
              />
            )}
          </div>
        )}
        <div className="flex flex-col gap-3 p-4.5">
          <p className="flex items-center gap-2 text-secundario text-tinta-media" role="status">
            {posicion === undefined ? (
              "Buscando tu ubicación…"
            ) : posicion ? (
              <>
                <LocateFixed aria-hidden className="size-5 text-ok" />
                Ubicación guardada · precisión {posicion.precision} m
              </>
            ) : (
              <>
                <MapPinOff aria-hidden className="size-5 shrink-0" />
                No pudimos tomar la ubicación. Se guarda igual, sin ubicación.
              </>
            )}
          </p>
          {posicion === null && (
            <Button variante="outline" tamanio="M" ancho icono={<LocateFixed aria-hidden />} disabled={ocupado} onClick={reintentarUbicacion}>
              Probar de nuevo
            </Button>
          )}
          {principal ? (
            <>
              <p className="text-cuerpo-l">
                {accion === "retiro" && !preelegido && principal.id === tubo.clienteId ? "Figura en " : "Por dónde estás, parece que es "}
                <strong>{principal.nombre}</strong>
              </p>
              <p className="text-secundario text-tinta-media">
                {principal.tubos === 1 ? "Tiene 1 tubo tuyo ahora" : `Tiene ${principal.tubos} tubos tuyos ahora`}
              </p>
              <Button tamanio="L" ancho icono={<Check aria-hidden />} procesando={eligiendo === principal.id} disabled={ocupado} onClick={() => elegir(principal.id)}>
                Sí, es acá
              </Button>
              {sugeridos[1] && (
                <Button variante="outline" tamanio="M" ancho disabled={ocupado} onClick={() => elegir(sugeridos[1]!.id)}>
                  No, es {sugeridos[1].nombre}
                </Button>
              )}
            </>
          ) : (
            posicion !== undefined && <p className="text-cuerpo">No hay ningún cliente cerca. Buscalo por el nombre.</p>
          )}
        </div>
      </Card>

      <section className="flex flex-col gap-3" aria-labelledby="otro-cliente">
        <h2 id="otro-cliente" className="text-h2">{principal ? "¿Es otro cliente?" : "Buscá el cliente"}</h2>
        <SearchInput etiqueta="Buscar cliente por nombre o dirección" placeholder="Nombre o dirección" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        {filtrados.length > 0 ? (
          <ListGroup>
            {!busqueda && <p className="px-4 pt-3 text-secundario font-bold text-tinta-media">{recientes.some((id) => porId.has(id)) ? "Recientes" : "Con tubos tuyos"}</p>}
            {filtrados.map((c) => (
              <ListRow
                key={c.id}
                titulo={c.nombre}
                bajada={c.direccion ?? undefined}
                onClick={ocupado ? undefined : () => elegir(c.id)}
              />
            ))}
          </ListGroup>
        ) : (
          busqueda && <p className="text-cuerpo text-tinta-media">No encontramos ningún cliente con «{busqueda}».</p>
        )}
        {/* Los dos: el empleado carga el cliente rápido sin entrar a la pantalla de clientes (QA 14/12). */}
        <ButtonLink href={`/visita/cliente/nuevo?volver=${encodeURIComponent(volverAca)}`} variante="outline" tamanio="M" ancho icono={<Plus aria-hidden />}>
          Cliente nuevo
        </ButtonLink>
      </section>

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
          if (c) void elegir(c.cliente, true);
        }}
      />
    </div>
  );
}
