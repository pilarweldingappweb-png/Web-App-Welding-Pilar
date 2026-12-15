import type { Metadata } from "next";
import { Cabecera } from "@/components/layout/Cabecera";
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
    <div className="rounded-tarjeta border border-borde shadow-tarjeta bg-tarjeta">
    <details className="group">
      {/* Nombre e importe arriba; estado y "Ver detalle" abajo (QA 15/12: en el celu quedaba todo apretado). */}
      <summary className="flex min-h-16 cursor-pointer list-none flex-col gap-2.5 p-4 [&::-webkit-details-marker]:hidden">
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0">
            <span className="block text-cuerpo-l font-bold [overflow-wrap:anywhere]">{c.nombre}</span>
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
          <Money monto={c.total} className="shrink-0 text-h2" />
        </span>
        <span className="flex items-center justify-between gap-3">
          <StatusBadge estado={c.facturado ? "ok" : "neutro"}>{c.facturado ? "Facturado" : "Sin factura"}</StatusBadge>
          {/* "Ver detalle" y la flecha dicen que se despliega (QA 14/12). */}
          <span className="flex items-center gap-1 text-secundario font-semibold text-marca">
            <span className="group-open:hidden">Ver detalle</span>
            <span className="hidden group-open:inline">Ocultar</span>
            <ChevronDown aria-hidden className="size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          </span>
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
        <Link href={`/cobros?mes=${textoMes(anterior)}`} className={claseBoton({ variante: "outline", tamanio: "S" })} aria-label={`Ver ${nombreMes(anterior)}`}>
          <ChevronLeft aria-hidden />
        </Link>
        <h2 className="text-center text-cuerpo-l font-bold" aria-live="polite">
          {nombreMes(mes)}
        </h2>
        {haySiguiente ? (
          <Link href={`/cobros?mes=${textoMes(siguiente)}`} className={claseBoton({ variante: "outline", tamanio: "S" })} aria-label={`Ver ${nombreMes(siguiente)}`}>
            <ChevronRight aria-hidden />
          </Link>
        ) : (
          <span aria-hidden className={cn(claseBoton({ variante: "outline", tamanio: "S" }), "invisible")}>
            <ChevronRight />
          </span>
        )}
      </nav>

      {/* Compacto (QA 14/12): el total, una línea con el detalle y enseguida a quién cobrarle. */}
      {/* Rediseño 15/12: el total en una tarjeta azul marino, como el saldo en una app de banco. */}
      <div className="superficie-oscura flex flex-col gap-1 rounded-tarjeta bg-marca-oscuro p-4.5 text-blanco shadow-elevada">
        <p className="text-secundario font-bold text-sobre-oscuro-suave">Total a cobrar</p>
        <Money monto={cobro.total} className="text-display" />
        <p className="text-cuerpo text-sobre-oscuro-suave">
          Acarreos {formatearDinero(cobro.total_acarreo)} · Alquiler {formatearDinero(cobro.total_alquiler)} · Facturados {cobro.clientes_facturados} de {cobro.clientes.length}
        </p>
        <p className="text-secundario text-sobre-oscuro-suave">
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

async function Contenido({ searchParams }: { searchParams: PageProps<"/cobros">["searchParams"] }) {
  const sp = await searchParams;
  const ver = sp.ver === "deben" || sp.ver === "confirmar" ? sp.ver : "mes";
  const supabase = await supabaseServidor();
  const mes = mesPorDefecto(hoyAr());
  const [{ count }, { data: saldos }, { data: cobroCrudo }] = await Promise.all([
    supabase.from("pagos").select("id", { count: "exact", head: true }).eq("estado", "a_confirmar"),
    supabase.from("v_cliente_saldo").select("saldo").gt("saldo", 0),
    supabase.rpc("cobro_mes", { p_anio: mes.anio, p_mes: mes.mes }),
  ]);
  const cobro = esquemaCobro.safeParse(cobroCrudo);
  const teDeben = (saldos ?? []).reduce((a, x) => a + Number(x.saldo), 0);
  const filas = [
    { ver: "mes", texto: `${nombreMes(mes)}: a cobrar`, cifra: formatearDinero(cobro.success ? cobro.data.total : 0), tono: "" },
    { ver: "deben", texto: "Te deben", cifra: formatearDinero(teDeben), tono: teDeben > 0 ? "text-peligro-texto" : "" },
    { ver: "confirmar", texto: "Pagos a confirmar", cifra: String(count ?? 0), tono: count ? "text-alerta-texto" : "" },
  ] as const;
  return (
    <>
      {/* Benchmarking UX 2.3 (Jobber): tres filas con su número, que funcionan como pestañas. */}
      <nav aria-label="Secciones de cobros" className="flex flex-col divide-y divide-divisor overflow-hidden rounded-tarjeta border border-borde shadow-tarjeta bg-tarjeta">
        {filas.map((f) => (
          <Link
            key={f.ver}
            href={f.ver === "mes" ? "/cobros" : `/cobros?ver=${f.ver}`}
            replace
            aria-current={ver === f.ver ? "page" : undefined}
            className={cn(
              "flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-hover",
              ver === f.ver && "bg-hover shadow-[inset_4px_0_0_var(--color-tinta)]",
            )}
          >
            <span className={cn("min-w-0 flex-1 text-cuerpo", ver === f.ver && "font-bold")}>{f.texto}</span>
            <span className={cn("cifra shrink-0 text-cuerpo-l font-extrabold", f.tono)}>{f.cifra}</span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-tinta-suave" />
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
      <Cabecera titulo="Cobros" volver={{ href: "/", texto: "Hoy" }} />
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
