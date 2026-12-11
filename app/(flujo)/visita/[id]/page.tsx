import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { PenLine, ScanLine, Truck, Undo2 } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { ListGroup, ListRow } from "@/components/ui/ListRow";
import { Skeleton, SkeletonLista } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { hora } from "@/lib/fechas";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { esquemaVisita } from "@/lib/visita";

export const metadata: Metadata = { title: "Visita en curso" };

async function Contenido({ params }: { params: PageProps<"/visita/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await supabaseServidor();
  const { data, error } = await supabase.rpc("detalle_visita", { p_visita: id });
  if (error || !data) notFound();
  const visita = esquemaVisita.parse(data);
  if (!visita.abierta && visita.remito_id) redirect(`/remitos/${visita.remito_id}`);
  const entregados = visita.items.filter((i) => i.accion === "entrega").length;
  const retirados = visita.items.length - entregados;

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <p className="text-cuerpo font-bold text-tinta-media">Visita en curso</p>
        <h1 className="text-display compu:text-h1-compu">{visita.cliente.nombre}</h1>
        {visita.cliente.direccion && <p className="text-cuerpo text-tinta-media">{visita.cliente.direccion}</p>}
      </div>
      <p className="text-cuerpo-l">
        {entregados > 0 && `${entregados} ${entregados === 1 ? "entregado" : "entregados"}`}
        {entregados > 0 && retirados > 0 && " · "}
        {retirados > 0 && `${retirados} ${retirados === 1 ? "retirado" : "retirados"}`}
      </p>
      <ListGroup>
        {visita.items.map((i) => (
          <ListRow
            key={`${i.tubo_id}-${i.ocurrido_en}`}
            icono={i.accion === "entrega" ? <Truck /> : <Undo2 />}
            iconoTono={i.accion === "entrega" ? "info" : "retiro"}
            titulo={<span className="codigo">{i.codigo}</span>}
            bajada={`${i.gas}${i.capacidad ? ` · ${i.capacidad}` : ""} · ${hora(new Date(i.ocurrido_en))}`}
            extra={<StatusBadge estado={i.accion === "entrega" ? "info" : "neutro"}>{i.accion === "entrega" ? "Entregado" : "Retirado"}</StatusBadge>}
          />
        ))}
      </ListGroup>
      <div className="mt-2 flex flex-col gap-3">
        <ButtonLink href={`/visita/${id}/firma`} tamanio="L" ancho icono={<PenLine aria-hidden />}>
          Terminar y firmar
        </ButtonLink>
        <ButtonLink href={`/escanear?visita=${id}`} variante="outline" tamanio="L" ancho icono={<ScanLine aria-hidden />}>
          ¿Otro tubo en este cliente? Escanealo
        </ButtonLink>
      </div>
    </>
  );
}

export default function PaginaVisita({ params }: PageProps<"/visita/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4" aria-busy>
          <Skeleton className="h-14 w-64" />
          <SkeletonLista filas={2} />
          <Skeleton className="h-15 w-full" />
        </div>
      }
    >
      <Contenido params={params} />
    </Suspense>
  );
}
