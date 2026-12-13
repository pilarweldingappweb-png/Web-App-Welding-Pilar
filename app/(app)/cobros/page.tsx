import type { Metadata } from "next";
import { BackLink } from "@/components/ui/LinkText";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton, SkeletonLista } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Money } from "@/components/ui/Texto";
import { claseBoton } from "@/components/ui/Button";
import { diaMes, esquemaCobro, leerMes, mesPorDefecto, nombreMes, sumarMeses, textoMes, type ClienteCobro } from "@/lib/cobro";
import { formatearDinero } from "@/lib/dinero";
import { hoyAr } from "@/lib/fechas";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { cn } from "@/lib/cn";
import { PagosAConfirmar } from "./PagosAConfirmar";
import { TeDeben } from "./TeDeben";

export const metadata: Metadata = { title: "Cobros" };

function FilaCliente({ c, periodo }: { c: ClienteCobro; periodo: string }) {
  const acarreos = c.acarreos.length;
  return (
    <details className="group rounded-tarjeta border-[1.5px] border-borde bg-tarjeta">
      <summary className="flex min-h-16 cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1 p-4 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 basis-48">
          <span className="block text-cuerpo-l font-bold">{c.nombre}</span>
          <span className="block text-secundario text-tinta-media">
            {acarreos > 0 ? `${acarreos} ${acarreos === 1 ? "entregado" : "entregados"} × acarreo` : "Sin entregas"}
            {" · "}
            {c.alquileres.length > 0
              ? `${c.alquileres.length} ${c.alquileres.length === 1 ? "mes" : "meses"} de alquiler`
              : c.paga_alquiler
                ? "Sin meses cumplidos"
                : "No paga alquiler"}
          </span>
        </span>
        <span className="flex items-center gap-3">
          <StatusBadge estado={c.facturado ? "ok" : "neutro"}>{c.facturado ? "Facturado" : "Sin factura"}</StatusBadge>
          <Money monto={c.total} className="text-h2" />
        </span>
      </summary>
      <div className="flex flex-col gap-4 border-t border-divisor p-4">
        {c.acarreos.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <p className="text-secundario font-bold text-tinta-media">Acarreos · {formatearDinero(c.importe_acarreo)}</p>
            <ul className="flex flex-col divide-y divide-divisor">
              {c.acarreos.map((a) => (
                <li key={a.movimiento_id} className="flex flex-wrap justify-between gap-x-3 py-1.5 text-cuerpo">
                  <span>
                    {diaMes(a.fecha)} · <span className="codigo">{a.codigo}</span> · {a.gas}
                    {a.remito ? ` · remito ${String(a.remito).padStart(6, "0")}` : ""}
                  </span>
                  <Money monto={a.precio} />
                </li>
              ))}
            </ul>
          </div>
        )}
        {c.alquileres.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <p className="text-secundario font-bold text-tinta-media">Alquiler · {formatearDinero(c.importe_alquiler)}</p>
            <ul className="flex flex-col divide-y divide-divisor">
              {c.alquileres.map((l) => (
                <li key={`${l.estadia_id}-${l.mes_numero}`} className="flex flex-wrap justify-between gap-x-3 py-1.5 text-cuerpo">
                  <span>
                    <span className="codigo">{l.codigo}</span> · entregado el {diaMes(l.desde)} · mes {l.mes_numero} cumplido el {diaMes(l.cumplido)} ({l.dias} días)
                  </span>
                  <Money monto={l.importe} />
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap gap-x-6">
          {!c.facturado && c.total > 0 && (
            <Link href={`/clientes/${c.cliente_id}/factura?periodo=${periodo}&importe=${c.total}`} className="inline-flex min-h-12 items-center text-cuerpo font-bold underline">
              Cargar factura
            </Link>
          )}
          <Link href={`/clientes/${c.cliente_id}`} className="inline-flex min-h-12 items-center text-cuerpo font-bold underline">
            Ver cliente
          </Link>
        </div>
      </div>
    </details>
  );
}

async function CobroMes({ sp }: { sp: Awaited<PageProps<"/cobros">["searchParams"]> }) {
  const hoy = hoyAr();
  const mes = leerMes(typeof sp.mes === "string" ? sp.mes : null) ?? mesPorDefecto(hoy);
  const supabase = await supabaseServidor();
  const { data, error } = await supabase.rpc("cobro_mes", { p_anio: mes.anio, p_mes: mes.mes });
  if (error) throw error;
  const cobro = esquemaCobro.parse(data);
  const enCurso = textoMes(mes) === hoy.slice(0, 7);
  const anterior = sumarMeses(mes, -1);
  const siguiente = sumarMeses(mes, 1);

  return (
    <>
      <nav aria-label="Elegir mes" className="flex items-center justify-between gap-2">
        <Link href={`/cobros?mes=${textoMes(anterior)}`} className={claseBoton({ variante: "outline", tamanio: "M" })} aria-label={`Ver ${nombreMes(anterior)}`}>
          <ChevronLeft aria-hidden />
        </Link>
        <h2 className="text-center text-h2" aria-live="polite">
          {nombreMes(mes)}
        </h2>
        <Link href={`/cobros?mes=${textoMes(siguiente)}`} className={claseBoton({ variante: "outline", tamanio: "M" })} aria-label={`Ver ${nombreMes(siguiente)}`}>
          <ChevronRight aria-hidden />
        </Link>
      </nav>

      <div className="grid grid-cols-2 gap-3 compu:grid-cols-4">
        <StatTile oscuro orden="arriba" cifra={formatearDinero(cobro.total)} etiqueta="Total a cobrar" className="col-span-2 compu:col-span-1" />
        <StatTile orden="arriba" cifra={formatearDinero(cobro.total_acarreo)} etiqueta="Acarreos" detalle={`${cobro.tubos_entregados} ${cobro.tubos_entregados === 1 ? "tubo entregado" : "tubos entregados"}`} />
        <StatTile orden="arriba" cifra={formatearDinero(cobro.total_alquiler)} etiqueta="Alquiler" detalle={`${cobro.meses_alquiler} ${cobro.meses_alquiler === 1 ? "mes cumplido" : "meses cumplidos"}`} />
        <StatTile orden="arriba" cifra={`${cobro.clientes_facturados} de ${cobro.clientes.length}`} etiqueta="Clientes con factura" className="col-span-2 compu:col-span-1" />
      </div>
      <p className="text-secundario text-tinta-media">
        No incluye el gas.{enCurso ? " El mes está en curso: el alquiler suma los meses que se cumplen hasta hoy." : ""}
      </p>

      <a href={`/api/cobros/excel?mes=${textoMes(mes)}`} className={claseBoton({ variante: "outline", tamanio: "M" })} download>
        <Download aria-hidden />
        <span>Bajar a Excel</span>
      </a>

      {cobro.clientes.length === 0 ? (
        <EmptyState titulo="Nada para cobrar este mes" bajada="No hubo entregas ni meses de alquiler cumplidos." />
      ) : (
        <div className="flex flex-col gap-3">
          {cobro.clientes.map((c) => (
            <FilaCliente key={c.cliente_id} c={c} periodo={cobro.periodo} />
          ))}
        </div>
      )}
    </>
  );
}

const PESTANIAS = [
  { ver: "mes", texto: "Alquiler del mes" },
  { ver: "deben", texto: "Te deben" },
  { ver: "confirmar", texto: "Pagos a confirmar" },
] as const;

async function Contenido({ searchParams }: { searchParams: PageProps<"/cobros">["searchParams"] }) {
  const sp = await searchParams;
  const ver = sp.ver === "deben" || sp.ver === "confirmar" ? sp.ver : "mes";
  const supabase = await supabaseServidor();
  const { count } = await supabase.from("pagos").select("id", { count: "exact", head: true }).eq("estado", "a_confirmar");
  return (
    <>
      <nav aria-label="Secciones de cobros" className="grid grid-cols-3 gap-1 rounded-boton-m bg-hover p-1">
        {PESTANIAS.map((p) => (
          <Link
            key={p.ver}
            href={p.ver === "mes" ? "/cobros" : `/cobros?ver=${p.ver}`}
            replace
            aria-current={ver === p.ver ? "page" : undefined}
            className={cn(
              "flex min-h-12 items-center justify-center rounded-boton-s px-2 text-center text-boton-s font-bold",
              ver === p.ver ? "bg-tarjeta text-tinta shadow-sm" : "text-tinta-media",
            )}
          >
            {p.texto}
            {p.ver === "confirmar" && count ? ` · ${count}` : ""}
          </Link>
        ))}
      </nav>
      {ver === "deben" ? <TeDeben /> : ver === "confirmar" ? <PagosAConfirmar /> : <CobroMes sp={sp} />}
    </>
  );
}

export default function PaginaCobros({ searchParams }: PageProps<"/cobros">) {
  return (
    <>
      {/* En el celu estas pantallas no están en el menú de abajo: "Hoy" para volver (en la compu está la barra de arriba). */}
      <BackLink href="/" texto="Hoy" className="compu:hidden" />
      <h1 className="text-display compu:text-h1-compu">Cobros</h1>
      <Suspense
        fallback={
          <Card className="flex flex-col gap-3" aria-busy>
            <Skeleton className="h-12 w-full" />
            <SkeletonLista filas={4} />
          </Card>
        }
      >
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}
