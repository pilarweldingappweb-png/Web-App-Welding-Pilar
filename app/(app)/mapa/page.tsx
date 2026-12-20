import type { Metadata } from "next";
import { Cabecera } from "@/components/layout/Cabecera";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Skeleton } from "@/components/ui/Skeleton";
import { hoyAr } from "@/lib/fechas";
import { nombreParaMostrar } from "@/lib/nombre-cliente";
import type { ParadaRecorrido } from "@/lib/recorrido";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import { BotonAgregarParada } from "../recorrido/Recorrido";
import type { ClienteMapa } from "./Mapa";
import { MapaYRecorrido, type VistaMapa } from "./MapaYRecorrido";

export const metadata: Metadata = { title: "Mapa y recorrido" };

async function Contenido({ ver }: { ver: VistaMapa | null }) {
  const sesion = await sesionActual();
  if (!sesion) redirect("/login");
  if (sesion.rol !== "duenio") redirect("/");
  const supabase = await supabaseServidor();
  const hoy = hoyAr();
  const [{ data: cs, error }, { data: tubos }, { data: avisos }, { data: paradas, error: errorParadas }, { data: opciones }, { data: llenos }] =
    await Promise.all([
      supabase.from("clientes").select("id, nombre, direccion, lat, lng, paga_alquiler").eq("activo", true).order("nombre"),
      supabase.from("tubos").select("cliente_id").eq("estado", "cliente"),
      supabase.from("v_avisos").select("cliente_id, tipo").in("tipo", ["ph_por_vencer", "ph_vencida"]),
      supabase
        .from("paradas")
        .select("id, orden, hecha, cliente_id, destino, pedidos(id, tipo, cantidad, nota), clientes(nombre, direccion, lat, lng, paga_alquiler)")
        .eq("fecha", hoy)
        .order("orden"),
      // Cuántos tubos tiene cada cliente ahora: un retiro no puede pedir más (la base también lo controla).
      supabase.from("clientes").select("id, nombre, direccion, tubos(count)").eq("activo", true).eq("tubos.estado", "cliente").order("nombre"),
      // Llenos que se pueden llevar: "Llevar llenos" no puede pedir más (la base también lo controla).
      supabase.rpc("llenos_para_entregar"),
    ]);
  if (error) throw error;
  if (errorParadas) throw errorParadas;

  // Vencida pesa más que por vencer: si tiene las dos, se marca vencida.
  const prueba = new Map<string, "por_vencer" | "vencida">();
  for (const a of avisos ?? []) {
    if (!a.cliente_id) continue;
    if (a.tipo === "ph_vencida" || !prueba.has(a.cliente_id)) prueba.set(a.cliente_id, a.tipo === "ph_vencida" ? "vencida" : "por_vencer");
  }

  // Clientes con tubos (pestaña "Clientes con tubos").
  const cuenta = new Map<string, number>();
  for (const t of tubos ?? []) if (t.cliente_id) cuenta.set(t.cliente_id, (cuenta.get(t.cliente_id) ?? 0) + 1);
  const sinTubos = (cs ?? []).filter((c) => !cuenta.has(c.id)).length;
  // Si nadie tiene tubos, el mapa igual se muestra con los clientes ubicados en gris (rediseño 18/12).
  const grises =
    cuenta.size === 0
      ? (cs ?? []).flatMap((c) => (c.lat != null && c.lng != null ? [{ id: c.id, nombre: nombreParaMostrar(c.nombre), lat: c.lat, lng: c.lng }] : []))
      : [];
  const clientes: ClienteMapa[] = (cs ?? [])
    .filter((c) => cuenta.has(c.id))
    .map((c) => ({
      id: c.id,
      nombre: nombreParaMostrar(c.nombre),
      direccion: c.direccion,
      lat: c.lat,
      lng: c.lng,
      tubos: cuenta.get(c.id) ?? 0,
      pagaAlquiler: c.paga_alquiler,
      prueba: prueba.get(c.id) ?? null,
    }));

  // Paradas de hoy (pestaña "Recorrido de hoy").
  const lista: ParadaRecorrido[] = (paradas ?? []).map((p) => ({
    id: p.id,
    orden: p.orden,
    hecha: p.hecha,
    clienteId: p.cliente_id,
    nombre: p.clientes?.nombre ? nombreParaMostrar(p.clientes.nombre) : (p.destino ?? "Parada"),
    direccion: p.clientes?.direccion ?? null,
    lat: p.clientes?.lat ?? null,
    lng: p.clientes?.lng ?? null,
    pagaAlquiler: p.clientes?.paga_alquiler ?? false,
    prueba: p.cliente_id ? (prueba.get(p.cliente_id) ?? null) : null,
    pedido: p.pedidos ? { id: p.pedidos.id, tipo: p.pedidos.tipo === "retiro" ? "retiro" : "entrega", cantidad: p.pedidos.cantidad, nota: p.pedidos.nota } : null,
  }));
  // El número de cada parada que falta, el mismo que en el recorrido, para el pin del cliente.
  const enRecorrido: Record<string, number> = {};
  lista.forEach((p, i) => {
    if (!p.hecha && p.clienteId) enRecorrido[p.clienteId] = i + 1;
  });

  // Sin elegir: el recorrido si hay paradas que faltan; si no, los clientes.
  const inicial: VistaMapa = ver ?? (lista.some((p) => !p.hecha) ? "recorrido" : "clientes");
  return (
    <MapaYRecorrido
      inicial={inicial}
      recorrido={{
        paradas: lista,
        llenos: llenos ?? 0,
        clientes: (opciones ?? []).map((c) => ({ id: c.id, nombre: nombreParaMostrar(c.nombre), direccion: c.direccion, tubos: c.tubos[0]?.count ?? 0 })),
      }}
      mapa={{ clientes, esDuenio: true, sinTubos, grises, enRecorrido }}
    />
  );
}

async function ContenidoConVista({ searchParams }: { searchParams: PageProps<"/mapa">["searchParams"] }) {
  const v = (await searchParams).ver;
  return <Contenido ver={v === "recorrido" || v === "clientes" ? v : null} />;
}

/** Mapa y recorrido (19/12): una sola pantalla con dos pestañas. `/recorrido` lleva acá. */
export default function PaginaMapa({ searchParams }: PageProps<"/mapa">) {
  return (
    <>
      <Cabecera titulo="Mapa y recorrido" accion={<BotonAgregarParada />} />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <ContenidoConVista searchParams={searchParams} />
      </Suspense>
    </>
  );
}
