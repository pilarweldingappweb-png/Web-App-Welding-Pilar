import type { Metadata } from "next";
import { Cabecera } from "@/components/layout/Cabecera";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Skeleton } from "@/components/ui/Skeleton";
import { hoyAr } from "@/lib/fechas";
import type { ParadaRecorrido } from "@/lib/recorrido";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import { BotonAgregarParada, Recorrido } from "./Recorrido";
import { nombreParaMostrar } from "@/lib/nombre-cliente";

export const metadata: Metadata = { title: "Recorrido de hoy" };

async function Contenido() {
  const sesion = await sesionActual();
  if (!sesion) redirect("/login");
  if (sesion.rol !== "duenio") redirect("/");
  const supabase = await supabaseServidor();
  const hoy = hoyAr();
  const [{ data: paradas, error }, { data: clientes }, { data: avisos }, { data: llenos }] = await Promise.all([
    supabase
      .from("paradas")
      .select("id, orden, hecha, cliente_id, destino, pedidos(id, tipo, cantidad, nota), clientes(nombre, direccion, lat, lng, paga_alquiler)")
      .eq("fecha", hoy)
      .order("orden"),
    // Cuántos tubos tiene cada cliente ahora: un retiro no puede pedir más (la base también lo controla).
    supabase.from("clientes").select("id, nombre, direccion, tubos(count)").eq("activo", true).eq("tubos.estado", "cliente").order("nombre"),
    supabase.from("v_avisos").select("cliente_id, tipo").in("tipo", ["ph_por_vencer", "ph_vencida"]),
    // Llenos que se pueden llevar: "Llevar llenos" no puede pedir más (la base también lo controla).
    supabase.rpc("llenos_para_entregar"),
  ]);
  if (error) throw error;
  const prueba = new Map<string, "por_vencer" | "vencida">();
  for (const a of avisos ?? []) {
    if (!a.cliente_id) continue;
    if (a.tipo === "ph_vencida" || !prueba.has(a.cliente_id)) prueba.set(a.cliente_id, a.tipo === "ph_vencida" ? "vencida" : "por_vencer");
  }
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
  return (
    <Recorrido
      paradas={lista}
      llenos={llenos ?? 0}
      clientes={(clientes ?? []).map((c) => ({ id: c.id, nombre: nombreParaMostrar(c.nombre), direccion: c.direccion, tubos: c.tubos[0]?.count ?? 0 }))}
    />
  );
}

export default function PaginaRecorrido() {
  return (
    <>
      {/* En el celu estas pantallas no están en el menú de abajo: "Hoy" para volver (en la compu está la barra de arriba). */}
      <Cabecera titulo="Recorrido de hoy" volver={{ href: "/", texto: "Hoy" }} accion={<BotonAgregarParada />} />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Contenido />
      </Suspense>
    </>
  );
}
