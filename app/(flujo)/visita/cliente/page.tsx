import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { BackLink } from "@/components/ui/LinkText";
import { Skeleton, SkeletonLista } from "@/components/ui/Skeleton";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import { ElegirCliente, type ClienteOpcion } from "./ElegirCliente";

export const metadata: Metadata = { title: "¿Dónde lo dejás?" };

const UUID = /^[0-9a-f-]{36}$/i;

async function Contenido({ searchParams }: { searchParams: PageProps<"/visita/cliente">["searchParams"] }) {
  const [sp, sesion] = await Promise.all([searchParams, sesionActual()]);
  if (!sesion) redirect("/login");
  const tuboId = typeof sp.tubo === "string" && UUID.test(sp.tubo) ? sp.tubo : null;
  const accion = sp.accion === "retiro" ? "retiro" : "entrega";
  if (!tuboId) notFound();
  const supabase = await supabaseServidor();
  const [{ data: tubo }, { data: clientes }] = await Promise.all([
    supabase.from("v_tubo_publico").select("id, codigo, cliente_id").eq("id", tuboId).maybeSingle(),
    supabase.from("v_cliente_publico").select("id, nombre, direccion, lat, lng, tubos").order("nombre"),
  ]);
  if (!tubo) notFound();
  const lista: ClienteOpcion[] = (clientes ?? []).flatMap((c) =>
    c.id && c.nombre
      ? [{ id: c.id, nombre: c.nombre, direccion: c.direccion, lat: c.lat, lng: c.lng, tubos: c.tubos?.length ?? 0 }]
      : [],
  );
  const preelegido = typeof sp.cliente === "string" && UUID.test(sp.cliente) ? sp.cliente : null;
  return (
    <ElegirCliente
      tubo={{ id: tuboId, codigo: tubo.codigo ?? "", clienteId: tubo.cliente_id }}
      accion={accion}
      clientes={lista}
      esDuenio={sesion.rol === "duenio"}
      preelegido={preelegido}
      lleno={accion === "retiro" && sp.lleno === "1"}
    />
  );
}

export default function PaginaElegirCliente({ searchParams }: PageProps<"/visita/cliente">) {
  return (
    <>
      <BackLink href="/escanear" texto="Volver" />
      <Suspense
        fallback={
          <div className="flex flex-col gap-4" aria-busy>
            <Skeleton className="h-11 w-56" />
            <Skeleton className="h-64 w-full" />
            <SkeletonLista filas={3} />
          </div>
        }
      >
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}
