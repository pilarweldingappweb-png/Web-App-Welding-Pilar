import { ListaPaginada } from "@/components/ui/Paginador";
import { claseBoton, ButtonLink } from "@/components/ui/Button";
import type { Metadata } from "next";
import { Cabecera } from "@/components/layout/Cabecera";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleCheck, MessageCircle, Phone } from "lucide-react";
import { AlertRow } from "@/components/ui/AlertRow";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonLista } from "@/components/ui/Skeleton";
import { agruparAvisos, claveAviso, leerAvisos, textoAviso, tituloSeccion, TONO_AVISO, type Aviso } from "@/lib/avisos";
import { formatearDinero } from "@/lib/dinero";
import { hoyAr } from "@/lib/fechas";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import { linkWhatsApp, textoRecordatorio, textoTuboParado } from "@/lib/whatsapp";
import { MandarAPrueba, MarcarVistos, PosponerAviso } from "./AccionesAviso";
import { SumarAlRecorrido } from "./SumarAlRecorrido";
import { accionesPosibles, ESTADOS_TUBO, type EstadoTubo } from "@/lib/estados";

/** Dónde tiene que estar el tubo para mandarlo a prueba desde el aviso (en un cliente, primero se retira). */
const PUEDE_IR_A_PRUEBA = ["galpon_lleno", "galpon_vacio", "camion"];

export const metadata: Metadata = { title: "Avisos" };

// Rediseño 15/12: acciones como pastillas blancas con borde, en vez de links subrayados.
const claseAccion = claseBoton({ variante: "outline", tamanio: "S" });

function Acciones({ a, esDuenio }: { a: Aviso; esDuenio: boolean }) {
  const acciones = [];
  if (esDuenio && a.tuboId && a.codigo && (a.tipo === "ph_vencida" || a.tipo === "ph_por_vencer") && PUEDE_IR_A_PRUEBA.includes(a.detalle ?? "")) {
    acciones.push(<MandarAPrueba key="prueba" tuboId={a.tuboId} codigo={a.codigo} />);
  }
  // El empleado solo ve "Ver tubo" si con ese tubo tiene algo para hacer (21/12): si no, lo llevaba a una pantalla vacía.
  const conAlgoParaHacer =
    esDuenio ||
    !a.detalle ||
    !(a.detalle in ESTADOS_TUBO) ||
    // Mismas reglas que «¿Qué hacés con este tubo?»: con la prueba vencida no entrega ni lo carga al camión.
    accionesPosibles(a.detalle as EstadoTubo, false).some((x) => a.tipo !== "ph_vencida" || (x !== "entrega" && x !== "carga_camion"));
  if (a.tuboId && a.tipo !== "parado" && conAlgoParaHacer) {
    acciones.push(
      // El empleado no tiene la hoja de vida: va a "¿Qué hacés con este tubo?" (QA 14/12).
      <Link key="tubo" href={esDuenio ? `/tubos/${a.tuboId}?desde=/avisos` : `/tubos/${a.tuboId}/accion`} className={claseAccion}>
        Ver tubo
      </Link>,
    );
  }
  if (a.tipo === "parado" && a.clienteId) {
    acciones.push(<SumarAlRecorrido key="sumar" clienteId={a.clienteId} yaEsta={a.enRecorrido} />);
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
    if (a.tuboId && a.codigo) acciones.push(<PosponerAviso key="posponer" tuboId={a.tuboId} codigo={a.codigo} />);
  }
  if (a.tipo === "deuda_vencida" && a.telefono) {
    acciones.push(
      <a
        key="wa"
        href={linkWhatsApp(
          a.telefono,
          textoRecordatorio({
            cliente: a.cliente ?? "",
            // La fecha de la factura viene como DD/MM/AAAA en el detalle del aviso.
            facturas: [{ numero: a.codigo ?? "", fecha: (a.detalle ?? a.fecha!).split("/").reverse().join("-"), saldo: a.monto ?? 0, vencimiento: a.fecha }],
            hoy: hoyAr(),
          }),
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
  return acciones.length ? <div className="flex flex-wrap gap-2 compu:justify-end">{acciones}</div> : null;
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
  const claveDe = (a: Aviso) => claveAviso({ tipo: a.tipo, tubo_id: a.tuboId, ref_id: a.refId, cliente_id: a.clienteId, fecha: a.fecha });
  const seccion = ver ? SECCIONES[ver] : undefined;
  const avisos = seccion ? todos.filter((a) => seccion.tipos.includes(a.tipo)) : todos;
  const grupos = agruparAvisos(avisos);
  const umbrales = { parado: cfg?.umbral_parado_dias ?? 60, sinMovimiento: cfg?.umbral_sin_movimiento_dias ?? 120 };

  const verTodos = seccion && todos.length > avisos.length && (
    <Link href="/avisos" className="inline-flex min-h-12 items-center self-start text-cuerpo font-bold underline underline-offset-4">
      Ver todos los avisos ({todos.length})
    </Link>
  );
  const vistos = <MarcarVistos visibles={avisos.map(claveDe)} todas={todos.map(claveDe)} />;
  // Los parados de clientes que ya están en el recorrido de hoy se muestran, pero no suman.
  const enRecorrido = avisos.filter((a) => a.tipo === "parado" && a.enRecorrido).length;
  const paraAtender = avisos.length - enRecorrido;
  if (grupos.length === 0) {
    return (
      <>
        {vistos}
        <EmptyState icono={<CircleCheck />} titulo="Todo en orden" bajada="No hay nada que atender." accion={<ButtonLink href="/" variante="outline" tamanio="M">Volver a Hoy</ButtonLink>} />
        {verTodos}
      </>
    );
  }
  return (
    <>
      {vistos}
      <p className="text-cuerpo text-tinta-media">
        {seccion ? `${seccion.titulo}: ${paraAtender}` : paraAtender === 1 ? "1 aviso" : `${paraAtender} avisos`}
        {enRecorrido > 0 ? ` · ${enRecorrido === 1 ? "1 tubo parado ya está" : `${enRecorrido} tubos parados ya están`} en el recorrido de hoy` : ""}
      </p>
      {grupos.map((g) => (
        <section key={g.tipo} className="flex flex-col gap-2.5" aria-labelledby={`av-${g.tipo}`}>
          <h2 id={`av-${g.tipo}`} className="text-h2">
            {tituloSeccion(g.tipo, umbrales)} <span className="text-tinta-media">· {g.avisos.length}</span>
          </h2>
          {/* Con muchos avisos del mismo tipo se ven los primeros y el resto queda plegado: 23 tubos parados
              uno abajo del otro llenaban varias pantallas (QA 14/12). En la compu van en dos columnas. */}
          <ul className="grid gap-3">
            {g.avisos.slice(0, VISIBLES).map((a, i) => (
              <ItemAviso key={`${a.tipo}-${a.tuboId ?? a.refId ?? i}-${a.refId ?? ""}`} a={a} esDuenio={sesion.rol === "duenio"} />
            ))}
          </ul>
          {g.avisos.length > VISIBLES && (
            <details className="flex flex-col gap-3">
              <summary className="inline-flex min-h-12 w-fit cursor-pointer items-center text-cuerpo font-bold underline decoration-2 underline-offset-4">
                {g.avisos.length - VISIBLES === 1 ? "Ver 1 más" : `Ver los otros ${g.avisos.length - VISIBLES}`}
              </summary>
              {/* De a 10 por página (19/12, sin scroll infinito). */}
              <ListaPaginada como="ul" id={`av-mas-${g.tipo}`} nombre="avisos" className="mt-3 grid gap-3">
                {g.avisos.slice(VISIBLES).map((a, i) => (
                  <ItemAviso key={`${a.tipo}-${a.tuboId ?? a.refId ?? i}-${a.refId ?? ""}`} a={a} esDuenio={sesion.rol === "duenio"} />
                ))}
              </ListaPaginada>
            </details>
          )}
        </section>
      ))}
      {verTodos}
    </>
  );
}

/** Cuántos avisos de un mismo tipo se ven sin tocar "Ver los otros". */
const VISIBLES = 5;

function ItemAviso({ a, esDuenio }: { a: Aviso; esDuenio: boolean }) {
  const t = textoAviso(a, formatearDinero);
  return (
    // Compu: el aviso a lo ancho y los botones a la derecha (19/12: en dos columnas quedaban desparejos).
    <li className="flex flex-col gap-1 compu:grid compu:grid-cols-[minmax(0,1fr)_auto] compu:items-center compu:gap-4">
      <AlertRow tono={TONO_AVISO[a.tipo]} titulo={t.titulo} bajada={t.bajada} />
      <Acciones a={a} esDuenio={esDuenio} />
    </li>
  );
}

export default function PaginaAvisos({ searchParams }: PageProps<"/avisos">) {
  return (
    <>
      <Cabecera titulo="Avisos" />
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
