import type { Metadata } from "next";
import { BackLink } from "@/components/ui/LinkText";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight, Download, FileUp } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton, SkeletonLista } from "@/components/ui/Skeleton";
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
    <div className="rounded-tarjeta border-[1.5px] border-borde bg-tarjeta">
    <details className="group">
      <summary className="flex min-h-16 cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-2 p-4 [&::-webkit-details-marker]:hidden">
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
          {/* La flecha dice que se despliega (QA 14/12). */}
          <ChevronDown aria-hidden className="size-6 shrink-0 text-tinta-media transition-transform group-open:rotate-180" />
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
          <Link href={`/clientes/${c.cliente_id}`} className="inline-flex min-h-12 items-center text-cuerpo font-bold underline">
            Ver cliente
          </Link>
        </div>
      </div>
    </details>
      {/* "Cargar factura" a la vista, sin desplegar (QA 14/12); fuera del summary para que no sea un botón dentro de otro. */}
      {!c.facturado && c.total > 0 && (
        <div className="px-4 pb-4">
          <Link href={`/clientes/${c.cliente_id}/factura?periodo=${periodo}&importe=${c.total}`} className={claseBoton({ variante: "outline", tamanio: "S" })}>
            <FileUp aria-hidden />
            Cargar factura
          </Link>
        </div>
      )}
    </div>
  );
}

async function CobroMes({ sp }: { sp: Awaited<PageProps<"/cobros">["searchParams"]> }) {
  const hoy = hoyAr();
  const pedido = leerMes(typeof sp.mes === "string" ? sp.mes : null);
  // No se pasa del mes actual (QA 14/12): un mes que todavía no empezó no tiene nada para cobrar.
  const mes = pedido && textoMes(pedido) <= hoy.slice(0, 7) ? pedido : mesPorDefecto(hoy);
  const supabase = await supabaseServidor();
  const { data, error } = await supabase.rpc("cobro_mes", { p_anio: mes.anio, p_mes: mes.mes });
  if (error) throw error;
  const cobro = esquemaCobro.parse(data);
  const enCurso = textoMes(mes) === hoy.slice(0, 7);
  const anterior = sumarMeses(mes, -1);
  const siguiente = sumarMeses(mes, 1);
  const haySiguiente = textoMes(siguiente) <= hoy.slice(0, 7);

  return (
    <>
      <nav aria-label="Elegir mes" className="flex items-center justify-between gap-2">
        <Link href={`/cobros?mes=${textoMes(anterior)}`} className={claseBoton({ variante: "outline", tamanio: "M" })} aria-label={`Ver ${nombreMes(anterior)}`}>
          <ChevronLeft aria-hidden />
        </Link>
        <h2 className="text-center text-h2" aria-live="polite">
          {nombreMes(mes)}
        </h2>
        {haySiguiente ? (
          <Link href={`/cobros?mes=${textoMes(siguiente)}`} className={claseBoton({ variante: "outline", tamanio: "M" })} aria-label={`Ver ${nombreMes(siguiente)}`}>
            <ChevronRight aria-hidden />
          </Link>
        ) : (
          <span aria-hidden className={cn(claseBoton({ variante: "outline", tamanio: "M" }), "invisible")}>
            <ChevronRight />
          </span>
        )}
      </nav>

      {/* Compacto (QA 14/12): el total, una línea con el detalle y enseguida a quién cobrarle. */}
      <div className="flex flex-col gap-1">
        <p className="text-secundario font-bold text-tinta-media">Total a cobrar</p>
        <Money monto={cobro.total} className="text-display" />
        <p className="text-cuerpo text-tinta-media">
          Acarreos {formatearDinero(cobro.total_acarreo)} · Alquiler {formatearDinero(cobro.total_alquiler)} · Facturados {cobro.clientes_facturados} de {cobro.clientes.length}
        </p>
        <p className="text-secundario text-tinta-suave">
          No incluye el gas.{enCurso ? " El mes está en curso: el alquiler suma los meses que se cumplen hasta hoy." : ""}
        </p>
      </div>

      {cobro.clientes.length === 0 ? (
        <EmptyState titulo="Nada para cobrar este mes" bajada="No hubo entregas ni meses de alquiler cumplidos." />
      ) : (
        <div className="flex flex-col gap-3">
          {cobro.clientes.map((c) => (
            <FilaCliente key={c.cliente_id} c={c} periodo={cobro.periodo} />
          ))}
        </div>
      )}

      <a href={`/api/cobros/excel?mes=${textoMes(mes)}`} className={claseBoton({ variante: "outline", tamanio: "M" })} download>
        <Download aria-hidden />
        <span>Bajar a Excel</span>
      </a>
    </>
  );
}

const PESTANIAS = [
  // Cortas, para que entren en un renglón (QA 14/12).
  { ver: "mes", texto: "Este mes" },
  { ver: "deben", texto: "Te deben" },
  { ver: "confirmar", texto: "A confirmar" },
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
              "relative flex min-h-12 items-center justify-center rounded-boton-s px-2 text-center text-boton-s font-bold",
              ver === p.ver ? "bg-tarjeta text-tinta shadow-sm" : "text-tinta-media",
            )}
          >
            {p.texto}
            {/* La cantidad en un globito arriba, como en Avisos: con " · 3" la pestaña se partía en dos renglones. */}
            {p.ver === "confirmar" && count ? (
              <>
                <span className="sr-only"> · {count}</span>
                <span aria-hidden className="absolute -top-1.5 -right-1 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-tarjeta bg-peligro px-1 text-minimo leading-none font-extrabold text-blanco">
                  {count}
                </span>
              </>
            ) : null}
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
