import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { ConCostado } from "@/components/layout/ConCostado";
import { Card } from "@/components/ui/Card";
import { BackLink } from "@/components/ui/LinkText";
import { Timeline } from "@/components/ui/Timeline";
import { Skeleton, SkeletonLista } from "@/components/ui/Skeleton";
import { fechaAr, fechaCorta, hora, hoyAr } from "@/lib/fechas";
import { nombreParaMostrar } from "@/lib/nombre-cliente";
import { normalizarTelefono } from "@/lib/telefono";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import { TEXTO_MOVIMIENTO, diasEntreFechas } from "@/lib/hoja-de-vida";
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
  // En la compu, al costado, lo último que le pasó (19/12: antes quedaba media pantalla vacía).
  let dias: number | null = null;
  let costado: ReactNode = null;
  if (sesion.rol === "duenio") {
    const { data: ultimos } = await supabase
      .from("movimientos")
      .select("id, tipo, ocurrido_en, clientes(nombre)")
      .eq("tubo_id", id)
      .order("ocurrido_en", { ascending: false })
      .limit(5);
    const ultimo = ultimos?.[0];
    if (ultimo?.ocurrido_en) dias = diasEntreFechas(fechaAr(new Date(ultimo.ocurrido_en)), hoy);
    if (ultimos?.length) {
      costado = (
        <Card className="flex flex-col gap-3">
          <h2 className="text-h2">Lo último que le pasó</h2>
          <Timeline
            items={ultimos.map((m) => {
              const cuando = new Date(m.ocurrido_en);
              const quien = m.clientes?.nombre ? nombreParaMostrar(m.clientes.nombre) : null;
              return {
                id: m.id,
                titulo: `${TEXTO_MOVIMIENTO[m.tipo]}${quien && m.tipo !== "baja" ? (m.tipo === "retiro" ? ` de ${quien}` : ` en ${quien}`) : ""}`,
                detalle: `${fechaCorta(cuando)} ${hora(cuando)}`,
              };
            })}
          />
        </Card>
      );
    }
  }

  // Empleado (21/12): no ve el historial; al costado, cómo sigue, para que no quede media pantalla vacía.
  if (sesion.rol !== "duenio") {
    costado = (
      <Card className="flex flex-col gap-3">
        <h2 className="text-h2">Cómo sigue</h2>
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-cuerpo text-tinta-media">
          <li>Elegí qué hacés con el tubo.</li>
          <li>Si es una entrega o un retiro, seguí escaneando los otros tubos de ese cliente.</li>
          <li>Al terminar, firma el cliente y sale el remito.</li>
        </ol>
        {telefonoNegocio && <p className="text-secundario text-tinta-suave">¿Algo no coincide? Tocá «Reportar un problema».</p>}
      </Card>
    );
  }

  return (
    <ConCostado costado={costado}>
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
        duenioNombre: tubo.propietario_nombre ? nombreParaMostrar(tubo.propietario_nombre) : null,
        phVence: tubo.ph_vence,
        phVencida: tubo.ph_vence !== null && tubo.ph_vence < hoyAr(),
        dias,
      }}
      esDuenio={sesion.rol === "duenio"}
      visita={visita}
      cliente={cliente}
    />
    </ConCostado>
  );
}

/** "Volver" a la ficha del cliente si se llegó desde ahí (`?desde=/clientes/<id>`); si no, al escáner. */
async function Volver({ searchParams }: Pick<PageProps<"/tubos/[id]/accion">, "searchParams">) {
  const { desde } = await searchParams;
  const ficha = typeof desde === "string" && /^\/clientes\/[0-9a-f-]{36}$/i.test(desde) ? desde : null;
  return <BackLink href={ficha ?? "/escanear"} texto={ficha ? "Cliente" : "Volver"} />;
}

export default function PaginaAccion(props: PageProps<"/tubos/[id]/accion">) {
  return (
    <>
      <Suspense fallback={<BackLink href="/escanear" texto="Volver" />}>
        <Volver searchParams={props.searchParams} />
      </Suspense>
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
