import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Skeleton } from "@/components/ui/Skeleton";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import { Mapa, type ClienteMapa } from "./Mapa";

export const metadata: Metadata = { title: "Mapa" };

async function Contenido() {
  const sesion = await sesionActual();
  if (!sesion) redirect("/login");
  const supabase = await supabaseServidor();
  let clientes: ClienteMapa[];
  if (sesion.rol === "duenio") {
    const [{ data: cs, error }, { data: tubos }, { data: avisos }] = await Promise.all([
      supabase.from("clientes").select("id, nombre, direccion, lat, lng, paga_alquiler").eq("activo", true).order("nombre"),
      supabase.from("tubos").select("cliente_id").eq("estado", "cliente"),
      supabase.from("v_avisos").select("cliente_id").in("tipo", ["ph_por_vencer", "ph_vencida"]),
    ]);
    if (error) throw error;
    const cuenta = new Map<string, number>();
    for (const t of tubos ?? []) if (t.cliente_id) cuenta.set(t.cliente_id, (cuenta.get(t.cliente_id) ?? 0) + 1);
    const conPh = new Set((avisos ?? []).flatMap((a) => (a.cliente_id ? [a.cliente_id] : [])));
    clientes = (cs ?? [])
      .filter((c) => cuenta.has(c.id))
      .map((c) => ({
        id: c.id,
        nombre: c.nombre,
        direccion: c.direccion,
        lat: c.lat,
        lng: c.lng,
        tubos: cuenta.get(c.id) ?? 0,
        estado: conPh.has(c.id) ? "prueba" : c.paga_alquiler ? "cobrando" : "sin_cargo",
      }));
  } else {
    const { data, error } = await supabase.from("v_cliente_publico").select("id, nombre, direccion, lat, lng, tubos").order("nombre");
    if (error) throw error;
    clientes = (data ?? []).flatMap((c) =>
      c.id && c.nombre && (c.tubos?.length ?? 0) > 0
        ? [{ id: c.id, nombre: c.nombre, direccion: c.direccion, lat: c.lat, lng: c.lng, tubos: c.tubos?.length ?? 0, estado: null }]
        : [],
    );
  }
  return <Mapa clientes={clientes} esDuenio={sesion.rol === "duenio"} />;
}

export default function PaginaMapa() {
  return (
    <>
      <h1 className="text-display compu:text-h1-compu">Mapa</h1>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Contenido />
      </Suspense>
    </>
  );
}
