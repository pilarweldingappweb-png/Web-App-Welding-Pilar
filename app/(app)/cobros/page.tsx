import type { Metadata } from "next";
import { Cabecera } from "@/components/layout/Cabecera";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight, Download, FileUp } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListaPaginada } from "@/components/ui/Paginador";
import { Skeleton, SkeletonLista } from "@/components/ui/Skeleton";
import { StatusText } from "@/components/ui/StatusText";
import { SummaryTabs } from "@/components/ui/SummaryTabs";
import { Money } from "@/components/ui/Texto";
import { claseBoton, ButtonLink } from "@/components/ui/Button";
import { diaMes, esquemaCobro, leerMes, mesPorDefecto, nombreMes, sumarMeses, textoMes, type ClienteCobro } from "@/lib/cobro";
import { formatearDinero } from "@/lib/dinero";
import { hoyAr } from "@/lib/fechas";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { cn } from "@/lib/cn";
import { PagosAConfirmar } from "./PagosAConfirmar";
import { TeDeben } from "./TeDeben";
import { nombreParaMostrar } from "@/lib/nombre-cliente";

export const metadata: Metadata = { title: "Cobros" };

const FLECHA = "flex size-12 items-center justify-center rounded-boton-s text-tinta hover:bg-hover [&_svg]:size-6";

function FilaCliente({ c, periodo }: { c: ClienteCobro; periodo: string }) {
  const acarreos = c.acarreos.length;
  return (
    // Compu (19/12): "Cargar factura" al costado y no en un renglón aparte; la tarjeta queda más baja.
    <div className="rounded-tarjeta border border-divisor bg-tarjeta compu:flex compu:items-start">
    <details className="group compu:min-w-0 compu:flex-1">
      {/* Nombre e importe arriba; estado y "Ver detalle" abajo (QA 15/12: en el celu quedaba todo apretado). */}
      <summary className="flex min-h-16 cursor-pointer list-none flex-col gap-2.5 p-4 [&::-webkit-details-marker]:hidden">
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0">
            <span className="block text-cuerpo-l font-bold [overflow-wrap:anywhere]">{nombreParaMostrar(c.nombre)}</span>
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
          <Money monto={c.total} tamanio="fila" className="shrink-0" />
        </span>
        <span className="flex items-center justify-between gap-3">
          <StatusText tono={c.facturado ? "ok" : "alerta"}>{c.facturado ? "Facturado" : "Sin factura"}</StatusText>
          {/* "Ver detalle" y la flecha dicen que se despliega (QA 14/12). */}
          <span className="flex min-h-12 items-center gap-1 text-secundario font-bold text-tinta underline decoration-2 underline-offset-4">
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
        <div className="px-4 pb-4 compu:shrink-0 compu:pt-4 compu:pl-0">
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
      {/* Taller claro: el mes en una línea, con flechas de 48 px sin recuadro. */}
      <nav aria-label="Elegir mes" className="flex items-center justify-between gap-2">
        <Link href={`/cobros?mes=${textoMes(anterior)}`} className={FLECHA} aria-label={`Ver ${nombreMes(anterior)}`}>
          <ChevronLeft aria-hidden />
        </Link>
        <h2 className="text-center text-h2" aria-live="polite">
          {nombreMes(mes)}
        </h2>
        {haySiguiente ? (
          <Link href={`/cobros?mes=${textoMes(siguiente)}`} className={FLECHA} aria-label={`Ver ${nombreMes(siguiente)}`}>
            <ChevronRight aria-hidden />
          </Link>
        ) : (
          <span aria-hidden className={cn(FLECHA, "invisible")}>
            <ChevronRight />
          </span>
        )}
      </nav>

      {/* Una línea que se lee de un vistazo; el desglose, plegado (auditoría UX 20/12: eran 3 renglones densos). */}
      {cobro.clientes.length > 0 && (
        <details className="group">
          <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center justify-between gap-x-4 gap-y-1 [&::-webkit-details-marker]:hidden">
            <span className="text-cuerpo-l font-bold">
              Facturaste {cobro.clientes_facturados} de {cobro.clientes.length}
            </span>
            <span className="inline-flex items-center gap-1 text-cuerpo font-bold underline decoration-2 underline-offset-[5px]">
              ¿Cómo se calcula?
              <ChevronDown aria-hidden className="size-5 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
            </span>
          </summary>
          <p className="pt-1 text-secundario text-tinta-media">
            Total {formatearDinero(cobro.total)}: acarreos {formatearDinero(cobro.total_acarreo)} · alquiler {formatearDinero(cobro.total_alquiler)}.
            {enCurso ? " El mes está en curso: el alquiler suma los meses que se cumplen hasta hoy." : ""}
          </p>
        </details>
      )}

      {cobro.clientes.length === 0 ? (
        <EmptyState titulo="Nada para cobrar este mes" bajada="No hubo entregas ni meses de alquiler cumplidos." accion={<ButtonLink href="/cobros?ver=deben" variante="outline" tamanio="M">Ver lo que te deben</ButtonLink>} />
      ) : (
        // De a 10 clientes por página (19/12, sin scroll infinito).
        <ListaPaginada id="lista-cobro-mes" nombre="clientes" className="flex flex-col gap-3">
          {cobro.clientes.map((c) => (
            <FilaCliente key={c.cliente_id} c={c} periodo={cobro.periodo} />
          ))}
        </ListaPaginada>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <p className="text-secundario text-tinta-suave">No incluye el gas.</p>
        <a
          href={`/api/cobros/excel?mes=${textoMes(mes)}`}
          download
          className="inline-flex min-h-12 items-center gap-2 text-cuerpo font-bold text-tinta underline decoration-2 underline-offset-[5px] [&_svg]:size-5"
        >
          <Download aria-hidden />
          Bajar a Excel
        </a>
      </div>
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
  const aCobrar = cobro.success ? cobro.data.total : 0;
  const clientesMes = cobro.success ? cobro.data.clientes.length : 0;
  return (
    <>
      {/* Taller claro: tres tarjetas resumen que funcionan como pestañas (Benchmarking UX 2.3, Jobber). */}
      <SummaryTabs
        etiqueta="Secciones de cobros"
        activo={ver}
        items={[
          {
            valor: "mes",
            titulo: "Para facturar",
            bajada: `${nombreMes(mes).split(" ")[0]} · ${clientesMes} ${clientesMes === 1 ? "cliente" : "clientes"}`,
            monto: formatearDinero(aCobrar),
            href: "/cobros",
          },
          {
            valor: "deben",
            titulo: "Te deben",
            // En cero, "Nada pendiente" en gris: "$0" y "0 pagos" parecían algo para mirar (auditoría UX 20/12).
            monto: teDeben > 0 ? <span className="text-peligro-texto">{formatearDinero(teDeben)}</span> : <span className="text-cuerpo font-bold text-tinta-suave">Nada pendiente</span>,
            href: "/cobros?ver=deben",
          },
          {
            valor: "confirmar",
            titulo: "Pagos a confirmar",
            monto: count ? <span className="text-alerta-texto">{`${count} ${count === 1 ? "pago" : "pagos"}`}</span> : <span className="text-cuerpo font-bold text-tinta-suave">Nada pendiente</span>,
            href: "/cobros?ver=confirmar",
          },
        ]}
      />
      {ver === "deben" ? <TeDeben /> : ver === "confirmar" ? <PagosAConfirmar /> : <CobroMes sp={sp} />}
    </>
  );
}

export default function PaginaCobros({ searchParams }: PageProps<"/cobros">) {
  return (
    <>
      {/* En el celu estas pantallas no están en el menú de abajo: "Hoy" para volver (en la compu está la barra de arriba). */}
      <Cabecera
        titulo="Cobros"
        volver={{ href: "/", texto: "Hoy" }}
        accion={
          // Rubén (21/12): las facturas de ARCA en PDF, varias juntas, sin cargarlas de a una.
          <ButtonLink href="/facturas/pdf" variante="outline" tamanio="M" icono={<FileUp aria-hidden />}>
            Subir facturas en PDF
          </ButtonLink>
        }
      />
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
