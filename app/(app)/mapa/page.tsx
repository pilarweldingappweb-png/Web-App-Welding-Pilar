import type { Metadata } from "next";
import { Cabecera } from "@/components/layout/Cabecera";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Skeleton } from "@/components/ui/Skeleton";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import { Mapa, type ClienteMapa } from "./Mapa";
import { nombreParaMostrar } from "@/lib/nombre-cliente";

export const metadata: Metadata = { title: "Mapa" };

async function Contenido() {
  const sesion = await sesionActual();
  if (!sesion) redirect("/login");
  const supabase = await supabaseServidor();
  let clientes: ClienteMapa[];
  let sinTubos = 0;
  // Si nadie tiene tubos, el mapa igual se muestra con los clientes ubicados en gris (rediseño 18/12).
  let grises: { id: string; nombre: string; lat: number; lng: number }[] = [];
  if (sesion.rol === "duenio") {
    const [{ data: cs, error }, { data: tubos }, { data: avisos }] = await Promise.all([
      supabase.from("clientes").select("id, nombre, direccion, lat, lng, paga_alquiler").eq("activo", true).order("nombre"),
      supabase.from("tubos").select("cliente_id").eq("estado", "cliente"),
      supabase.from("v_avisos").select("cliente_id, tipo").in("tipo", ["ph_por_vencer", "ph_vencida"]),
    ]);
    if (error) throw error;
    const cuenta = new Map<string, number>();
    for (const t of tubos ?? []) if (t.cliente_id) cuenta.set(t.cliente_id, (cuenta.get(t.cliente_id) ?? 0) + 1);
    // Vencida pesa más que por vencer: si tiene las dos, se marca vencida.
    const prueba = new Map<string, "por_vencer" | "vencida">();
    for (const a of avisos ?? []) {
      if (!a.cliente_id) continue;
      if (a.tipo === "ph_vencida" || !prueba.has(a.cliente_id)) prueba.set(a.cliente_id, a.tipo === "ph_vencida" ? "vencida" : "por_vencer");
    }
    sinTubos = (cs ?? []).filter((c) => !cuenta.has(c.id)).length;
    if (cuenta.size === 0)
      grises = (cs ?? []).flatMap((c) => (c.lat != null && c.lng != null ? [{ id: c.id, nombre: nombreParaMostrar(c.nombre), lat: c.lat, lng: c.lng }] : []));
    clientes = (cs ?? [])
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
  } else {
    const { data, error } = await supabase.from("v_cliente_publico").select("id, nombre, direccion, lat, lng, tubos").order("nombre");
    if (error) throw error;
    clientes = (data ?? []).flatMap((c) =>
      c.id && c.nombre && (c.tubos?.length ?? 0) > 0
        ? [{ id: c.id, nombre: nombreParaMostrar(c.nombre), direccion: c.direccion, lat: c.lat, lng: c.lng, tubos: c.tubos?.length ?? 0, pagaAlquiler: null, prueba: null }]
        : [],
    );
  }
  return <Mapa clientes={clientes} esDuenio={sesion.rol === "duenio"} sinTubos={sinTubos} grises={grises} />;
}

export default function PaginaMapa() {
  return (
    <>
      <Cabecera titulo="Mapa" />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Contenido />
      </Suspense>
    </>
  );
}
