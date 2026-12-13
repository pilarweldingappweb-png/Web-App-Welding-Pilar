import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleCheck, MessageCircle, Phone } from "lucide-react";
import { AlertRow } from "@/components/ui/AlertRow";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonLista } from "@/components/ui/Skeleton";
import { agruparAvisos, leerAvisos, textoAviso, tituloSeccion, TONO_AVISO, type Aviso } from "@/lib/avisos";
import { formatearDinero } from "@/lib/dinero";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import { linkWhatsApp, textoRecordatorio, textoTuboParado } from "@/lib/whatsapp";
import { SumarAlRecorrido } from "./SumarAlRecorrido";

export const metadata: Metadata = { title: "Avisos" };

const dia = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;
const claseAccion = "inline-flex min-h-12 items-center gap-1.5 text-cuerpo font-bold underline underline-offset-4";

function Acciones({ a, esDuenio }: { a: Aviso; esDuenio: boolean }) {
  const acciones = [];
  if (a.tuboId && a.tipo !== "parado") {
    acciones.push(
      <Link key="tubo" href={`/tubos/${a.tuboId}?desde=/avisos`} className={claseAccion}>
        Ver tubo
      </Link>,
    );
  }
  if (a.tipo === "parado" && a.clienteId) {
    acciones.push(<SumarAlRecorrido key="sumar" clienteId={a.clienteId} />);
    if (a.telefono) {
      acciones.push(
        <a
          key="wa"
          href={linkWhatsApp(a.telefono, textoTuboParado({ cliente: a.cliente ?? "", codigo: a.codigo ?? "", dias: a.dias, pagaAlquiler: a.detalle === "paga" }))}
          target="_blank"
          rel="noopener noreferrer"
          className={claseAccion}
        >
          <MessageCircle aria-hidden className="size-5" />
          WhatsApp
        </a>,
      );
    }
  }
  if (a.tipo === "deuda_vencida" && a.telefono) {
    acciones.push(
      <a
        key="wa"
        href={linkWhatsApp(
          a.telefono,
          textoRecordatorio({ cliente: a.cliente ?? "", factura: `N° ${a.codigo}`, fecha: a.detalle ?? "", importe: formatearDinero(a.monto ?? 0), vencimiento: dia(a.fecha!) }),
        )}
        target="_blank"
        rel="noopener noreferrer"
        className={claseAccion}
      >
        <MessageCircle aria-hidden className="size-5" />
        Recordarle por WhatsApp
      </a>,
    );
  }
  if (a.tipo === "deuda_vencida" && a.clienteId) {
    acciones.push(
      <Link key="cuenta" href={`/clientes/${a.clienteId}?ver=cuenta`} className={claseAccion}>
        Ver cuenta
      </Link>,
    );
  }
  if (a.tipo === "pago_a_confirmar") {
    acciones.push(
      <Link key="confirmar" href="/cobros?ver=confirmar" className={claseAccion}>
        Confirmar pago
      </Link>,
    );
  }
  if (a.tipo === "tanda_incompleta") {
    acciones.push(
      <Link key="tanda" href="/tandas" className={claseAccion}>
        Ver tandas
      </Link>,
    );
  }
  if ((a.tipo === "ph_por_vencer" || a.tipo === "sin_movimiento") && a.telefono && esDuenio) {
    acciones.push(
      <a key="tel" href={`tel:${a.telefono}`} className={claseAccion}>
        <Phone aria-hidden className="size-5" />
        Llamar al cliente
      </a>,
    );
  }
  return acciones.length ? <div className="flex flex-wrap gap-x-5 px-1">{acciones}</div> : null;
}

/** Secciones que se pueden abrir solas desde el Inicio ("2 pruebas por hacer" → solo las pruebas). */
const SECCIONES: Record<string, { tipos: string[]; titulo: string }> = {
  prueba: { tipos: ["ph_vencida", "ph_por_vencer"], titulo: "Pruebas por hacer" },
  parado: { tipos: ["parado"], titulo: "Tubos parados" },
};

async function Contenido({ ver }: { ver: string | null }) {
  const sesion = await sesionActual();
  if (!sesion) redirect("/login");
  const supabase = await supabaseServidor();
  const [{ data, error }, { data: cfg }] = await Promise.all([
    supabase.from("v_avisos").select("*"),
    supabase.from("negocio_config").select("umbral_parado_dias, umbral_sin_movimiento_dias").maybeSingle(),
  ]);
  if (error) throw error;
  const todos = leerAvisos(data ?? []);
  const seccion = ver ? SECCIONES[ver] : undefined;
  const avisos = seccion ? todos.filter((a) => seccion.tipos.includes(a.tipo)) : todos;
  const grupos = agruparAvisos(avisos);
  const umbrales = { parado: cfg?.umbral_parado_dias ?? 60, sinMovimiento: cfg?.umbral_sin_movimiento_dias ?? 120 };

  const verTodos = seccion && todos.length > avisos.length && (
    <Link href="/avisos" className="inline-flex min-h-11 items-center self-start text-cuerpo font-bold underline underline-offset-4">
      Ver todos los avisos ({todos.length})
    </Link>
  );
  if (grupos.length === 0) {
    return (
      <>
        <EmptyState icono={<CircleCheck />} titulo="Todo en orden" bajada="No hay nada que atender." />
        {verTodos}
      </>
    );
  }
  return (
    <>
      <p className="text-cuerpo text-tinta-media">
        {seccion ? `${seccion.titulo}: ${avisos.length}` : avisos.length === 1 ? "1 aviso" : `${avisos.length} avisos`}
      </p>
      {grupos.map((g) => (
        <section key={g.tipo} className="flex flex-col gap-2.5" aria-labelledby={`av-${g.tipo}`}>
          <h2 id={`av-${g.tipo}`} className="text-h2">
            {tituloSeccion(g.tipo, umbrales)} <span className="text-tinta-media">· {g.avisos.length}</span>
          </h2>
          <ul className="flex flex-col gap-3">
            {g.avisos.map((a, i) => {
              const t = textoAviso(a, formatearDinero);
              return (
                <li key={`${a.tipo}-${a.tuboId ?? a.refId ?? i}-${a.refId ?? ""}`} className="flex flex-col gap-1">
                  <AlertRow tono={TONO_AVISO[a.tipo]} titulo={t.titulo} bajada={t.bajada} />
                  <Acciones a={a} esDuenio={sesion.rol === "duenio"} />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {verTodos}
    </>
  );
}

export default function PaginaAvisos({ searchParams }: PageProps<"/avisos">) {
  return (
    <>
      <h1 className="text-display compu:text-h1-compu">Avisos</h1>
      <Suspense fallback={<SkeletonLista filas={5} />}>
        <ContenidoConFiltro searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ContenidoConFiltro({ searchParams }: { searchParams: PageProps<"/avisos">["searchParams"] }) {
  const sp = await searchParams;
  return <Contenido ver={typeof sp.ver === "string" ? sp.ver : null} />;
}
