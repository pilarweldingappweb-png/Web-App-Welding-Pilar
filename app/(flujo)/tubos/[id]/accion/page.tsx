import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { BackLink } from "@/components/ui/LinkText";
import { Skeleton, SkeletonLista } from "@/components/ui/Skeleton";
import { fechaAr, hoyAr } from "@/lib/fechas";
import { normalizarTelefono } from "@/lib/telefono";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import { diasEntreFechas } from "@/lib/hoja-de-vida";
import { AccionesTubo } from "./AccionesTubo";

export const metadata: Metadata = { title: "¿Qué hacés con este tubo?" };

const UUID = /^[0-9a-f-]{36}$/i;
const uuid = (v: string | string[] | undefined) => (typeof v === "string" && UUID.test(v) ? v : null);

async function Contenido({ params, searchParams }: PageProps<"/tubos/[id]/accion">) {
  const [{ id }, sp, sesion] = await Promise.all([params, searchParams, sesionActual()]);
  if (!sesion) redirect("/login");
  if (!UUID.test(id)) notFound();
  const supabase = await supabaseServidor();
  const { data: tubo } = await supabase.from("v_tubo_publico").select("*").eq("id", id).maybeSingle();
  if (!tubo) notFound();

  const visitaId = uuid(sp.visita);
  let visita: { id: string; clienteId: string; clienteNombre: string } | null = null;
  if (visitaId) {
    const { data } = await supabase.rpc("detalle_visita", { p_visita: visitaId });
    const d = data as { abierta?: boolean; cliente?: { id: string; nombre: string } } | null;
    if (d?.abierta && d.cliente) visita = { id: visitaId, clienteId: d.cliente.id, clienteNombre: d.cliente.nombre };
  }
  const clienteId = uuid(sp.cliente);
  let cliente: { id: string; nombre: string } | null = null;
  if (!visita && clienteId) {
    const { data } = await supabase.from("v_cliente_publico").select("id, nombre").eq("id", clienteId).maybeSingle();
    if (data?.id && data.nombre) cliente = { id: data.id, nombre: data.nombre };
  }

  // "Reportar un problema" (empleado): WhatsApp al teléfono del negocio.
  let telefonoNegocio: string | null = null;
  if (sesion.rol !== "duenio") {
    const { data: negocio } = await supabase.rpc("datos_negocio");
    const tel = (negocio as { telefono?: string | null } | null)?.telefono ?? null;
    telefonoNegocio = tel ? normalizarTelefono(tel) : null;
  }

  // Plazos de la prueba (Configuración): días de aviso y "Días antes del vencimiento para dejar de entregar".
  // Con `plazos_prueba` también los ve el empleado, que no lee la configuración.
  const { data: plazosCrudo } = await supabase.rpc("plazos_prueba");
  const plazos = plazosCrudo as { aviso?: number; entrega?: number } | null;
  const hoy = hoyAr();
  const diasPh = tubo.ph_vence ? diasEntreFechas(hoy, tubo.ph_vence) : null;
  // Desde cuándo está donde está: el último movimiento (solo el dueño ve los movimientos, por RLS).
  let dias: number | null = null;
  if (sesion.rol === "duenio") {
    const { data: ultimo } = await supabase.from("movimientos").select("ocurrido_en").eq("tubo_id", id).order("ocurrido_en", { ascending: false }).limit(1).maybeSingle();
    if (ultimo?.ocurrido_en) dias = diasEntreFechas(fechaAr(new Date(ultimo.ocurrido_en)), hoy);
  }

  return (
    <AccionesTubo
      prueba={{ dias: diasPh, aviso: plazos?.aviso ?? 60, entrega: plazos?.entrega ?? 30 }}
      telefonoNegocio={telefonoNegocio}
      tubo={{
        id: tubo.id ?? id,
        codigo: tubo.codigo ?? "",
        gas: tubo.gas ?? "",
        capacidad: tubo.capacidad,
        estado: tubo.estado ?? "galpon_lleno",
        clienteId: tubo.cliente_id,
        clienteNombre: tubo.cliente_nombre,
        phVence: tubo.ph_vence,
        phVencida: tubo.ph_vence !== null && tubo.ph_vence < hoyAr(),
        dias,
      }}
      esDuenio={sesion.rol === "duenio"}
      visita={visita}
      cliente={cliente}
    />
  );
}

export default function PaginaAccion(props: PageProps<"/tubos/[id]/accion">) {
  return (
    <>
      <BackLink href="/escanear" texto="Volver" />
      <Suspense
        fallback={
          <div className="flex flex-col gap-4" aria-busy>
            <Skeleton className="h-36 w-full" />
            <SkeletonLista filas={4} />
          </div>
        }
      >
        <Contenido {...props} />
      </Suspense>
    </>
  );
}
