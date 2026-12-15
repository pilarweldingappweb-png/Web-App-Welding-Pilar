import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { BackLink } from "@/components/ui/LinkText";
import { Skeleton } from "@/components/ui/Skeleton";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { esquemaVisita } from "@/lib/visita";
import { Firma } from "./Firma";

export const metadata: Metadata = { title: "Cerrar la entrega" };

async function Contenido({ params }: { params: PageProps<"/visita/[id]/firma">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await supabaseServidor();
  const { data, error } = await supabase.rpc("detalle_visita", { p_visita: id });
  if (error || !data) notFound();
  const visita = esquemaVisita.parse(data);
  if (!visita.abierta && visita.remito_id) redirect(`/remitos/${visita.remito_id}`);
  if (visita.items.length === 0) redirect(`/visita/${id}`);
  return (
    <Firma
      visitaId={id}
      cliente={visita.cliente.nombre}
      items={visita.items.map((i) => ({ tuboId: i.tubo_id, codigo: i.codigo, gas: i.capacidad ? `${i.gas} · ${i.capacidad}` : i.gas, accion: i.accion }))}
    />
  );
}

export default function PaginaFirma({ params }: PageProps<"/visita/[id]/firma">) {
  return (
    <>
      <Suspense fallback={<Skeleton className="h-12 w-24" />}>
        <Volver params={params} />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Contenido params={params} />
      </Suspense>
    </>
  );
}

async function Volver({ params }: { params: PageProps<"/visita/[id]/firma">["params"] }) {
  const { id } = await params;
  return <BackLink href={`/visita/${id}`} texto="Volver a la visita" />;
}
