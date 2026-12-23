import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ExternalLink, FileImage, Printer, ScanLine } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Card, CardDark } from "@/components/ui/Card";
import { BackLink, LinkText } from "@/components/ui/LinkText";
import { destinoSeguro } from "@/lib/acceso";
import { PhStamp, PlazoBar } from "@/components/ui/PhStamp";
import { RondaSteps } from "@/components/ui/RondaSteps";
import { Skeleton, SkeletonLista } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Timeline, type TimelineItem } from "@/components/ui/Timeline";
import { TuboDibujo } from "@/components/ui/TuboDibujo";
import { Money } from "@/components/ui/Texto";
import { estadoVisible, textoEstado } from "@/lib/estados";
import { fechaCorta, hora, hoyAr } from "@/lib/fechas";
import { TEXTO_MOVIMIENTO, alquilerEstadia, estadisticasTubo, linkMapa, pasoRonda } from "@/lib/hoja-de-vida";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { AccionesHoja } from "./AccionesHoja";
import { DeshacerMovimiento } from "./DeshacerMovimiento";
import { nombreParaMostrar } from "@/lib/nombre-cliente";

/** Nombre del cliente para mostrar (formato título, sin tocar el dato). */
const nm = <T extends string | null | undefined>(n: T): T => (n ? (nombreParaMostrar(n) as T) : n);

export const metadata: Metadata = { title: "Hoja de vida" };

/** Fecha sola de Argentina ("AAAA-MM-DD") como Date al mediodía, para mostrarla. */
const dia = (f: string) => new Date(`${f.slice(0, 10)}T12:00:00-03:00`);

async function Contenido({ params }: { params: PageProps<"/tubos/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await supabaseServidor();
  const [{ data: tubo }, { data: movs }, { data: estadias }, { data: perfiles }, { data: cfg }, { data: auditoria }] = await Promise.all([
    supabase.from("tubos").select("*, tipos_gas(nombre), clientes(nombre, paga_alquiler), tubos_de_clientes(cliente_id, clientes(nombre))").eq("id", id).maybeSingle(),
    supabase
      .from("movimientos")
      .select("id, tipo, ocurrido_en, lat, lng, notas, usuario_id, visita_id, estado_anterior, clientes(nombre), visitas(abierta)")
      .eq("tubo_id", id)
      .order("ocurrido_en", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("estadias").select("desde, hasta").eq("tubo_id", id).order("desde"),
    supabase.from("profiles").select("id, nombre"),
    supabase.from("negocio_config").select("periodo_alquiler_dias, aviso_ph_dias").maybeSingle(),
    supabase.from("auditoria").select("id, antes, despues, usuario_id, motivo, created_at").eq("tabla", "tubos").eq("registro_id", id),
  ]);
  const [{ data: alquilerAnio }, { data: clientes }] = await Promise.all([
    supabase.rpc("alquiler_tubo_anio", { p_tubo: id, p_anio: Number(hoyAr().slice(0, 4)) }),
    supabase.from("clientes").select("id, nombre").eq("activo", true).order("nombre"),
  ]);
  if (!tubo) notFound();

  const duenio = tubo.tubos_de_clientes ? { id: tubo.tubos_de_clientes.cliente_id, nombre: nm(tubo.tubos_de_clientes.clientes?.nombre) ?? "un cliente" } : null;
  const hoy = hoyAr();
  const nombres = new Map((perfiles ?? []).map((p) => [p.id, p.nombre]));
  const movimientos = movs ?? [];
  const ultimo = movimientos[0];
  const abierta = (estadias ?? []).find((e) => e.hasta === null);
  const periodo = cfg?.periodo_alquiler_dias ?? 30;
  const alquiler = abierta ? alquilerEstadia(abierta.desde, hoy, periodo) : null;
  const { vueltas, promedioDias } = estadisticasTubo(
    movimientos.map((m) => ({ tipo: m.tipo, fecha: m.ocurrido_en })),
    estadias ?? [],
    hoy,
  );
  const paso = pasoRonda(tubo.estado, ultimo?.tipo !== "retiro");
  const avisoDias = cfg?.aviso_ph_dias ?? 60;
  const faltanPh = tubo.ph_vence ? Math.round((dia(tubo.ph_vence).getTime() - dia(hoy).getTime()) / 86_400_000) : null;
  let certificadoUrl: string | null = null;
  if (tubo.certificado_path) {
    const { data } = await supabase.storage.from("certificados").createSignedUrl(tubo.certificado_path, 600);
    certificadoUrl = data?.signedUrl ?? null;
  }

  // Cambios de la fecha de prueba (prueba 4.4): quién y cuándo, desde la auditoría.
  const cambiosPh = (auditoria ?? []).flatMap((a) => {
    const antes = (a.antes as { ph_ultima?: string | null } | null)?.ph_ultima ?? null;
    const despues = (a.despues as { ph_ultima?: string | null } | null)?.ph_ultima ?? null;
    return a.antes && antes !== despues ? [{ ...a, antes, despues }] : [];
  });

  const items: (TimelineItem & { cuando: string })[] = [
    ...movimientos.map((m) => {
      const cuando = new Date(m.ocurrido_en);
      const partes = [`${fechaCorta(cuando)} ${hora(cuando)}`];
      if (m.usuario_id && nombres.get(m.usuario_id)) partes.push(nombres.get(m.usuario_id)!);
      if (m.notas) partes.push(m.notas);
      // Solo lo último y sin firmar: con el remito hecho se corrige con otro movimiento (la base lo controla igual).
      const deshacer = m === ultimo && (m.tipo === "entrega" || m.tipo === "retiro") && m.visita_id && m.visitas?.abierta && m.estado_anterior ? { accion: m.tipo, visita: m.visita_id } : null;
      const mapa = m.lat != null && m.lng != null ? linkMapa(m.lat, m.lng) : null;
      return {
        id: m.id,
        cuando: m.ocurrido_en,
        titulo: `${TEXTO_MOVIMIENTO[m.tipo]}${nm(m.clientes?.nombre) ? (m.tipo === "retiro" ? ` de ${nm(m.clientes?.nombre)}` : m.tipo === "baja" ? "" : ` en ${nm(m.clientes?.nombre)}`) : ""}`,
        detalle: partes.join(" · "),
        accion:
          mapa || deshacer ? (
            <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {mapa && (
                <a href={mapa} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center gap-1.5 font-bold underline">
                  <ExternalLink aria-hidden className="size-4" />
                  Ver en el mapa
                </a>
              )}
              {deshacer && <DeshacerMovimiento tubo={{ id: tubo.id, codigo: tubo.codigo }} visita={deshacer.visita} accion={deshacer.accion} cliente={nm(m.clientes?.nombre) ?? "el cliente"} />}
            </span>
          ) : undefined,
      };
    }),
    ...cambiosPh.map((a) => {
      const cuando = new Date(a.created_at);
      return {
        id: a.id,
        cuando: a.created_at,
        titulo: `Fecha de prueba cambiada: ${a.antes ? fechaCorta(dia(a.antes)) : "sin fecha"} → ${a.despues ? fechaCorta(dia(a.despues)) : "sin fecha"}`,
        detalle: [`${fechaCorta(cuando)} ${hora(cuando)}`, a.usuario_id ? nombres.get(a.usuario_id) : null, a.motivo].filter(Boolean).join(" · "),
      };
    }),
  ].sort((x, y) => y.cuando.localeCompare(x.cuando));

  const detalleTubo = [tubo.tipos_gas?.nombre, tubo.capacidad, tubo.material, tubo.anio_fabricacion].filter(Boolean).join(" · ");

  return (
    // Compu: ficha a la izquierda e historial a la derecha; una sola columna medía 1,5 a 1,8 pantallas (19/12).
    <div className="flex flex-col gap-4 compu:grid compu:grid-cols-2 compu:items-start compu:gap-6">
      <div className="flex min-w-0 flex-col gap-4">
      <CardDark className="flex items-center gap-4">
        <TuboDibujo className="h-30 w-14 shrink-0" />
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 className="codigo text-codigo-titulo [overflow-wrap:anywhere]">{tubo.codigo}</h1>
          <p className="text-cuerpo text-sobre-oscuro-suave">{detalleTubo}</p>
          {tubo.numero_grabado && <p className="text-secundario text-sobre-oscuro-suave">N° grabado {tubo.numero_grabado}</p>}
          {duenio && <p className="text-cuerpo font-bold">Es de {duenio.nombre}</p>}
          <StatusBadge estado={estadoVisible({ estado: tubo.estado, cliente: nm(tubo.clientes?.nombre), phVence: tubo.ph_vence }, hoy).tono} solido className="self-start">
            {estadoVisible({ estado: tubo.estado, cliente: nm(tubo.clientes?.nombre), phVence: tubo.ph_vence }, hoy).texto}
          </StatusBadge>
        </div>
      </CardDark>

      {paso && <RondaSteps actual={paso} />}

      <Card className="flex flex-col gap-1.5">
        {tubo.estado === "cliente" && abierta && alquiler ? (
          <>
            <p className="text-cuerpo-l">
              En <strong>{nm(tubo.clientes?.nombre)}</strong> desde el {fechaCorta(dia(abierta.desde))} ({alquiler.dias} {alquiler.dias === 1 ? "día" : "días"}).
            </p>
            {duenio ? (
              <p className="text-cuerpo text-tinta-media">Es un tubo de un cliente: no paga alquiler.</p>
            ) : tubo.clientes?.paga_alquiler ? (
              <p className="text-cuerpo text-tinta-media">
                Lleva {alquiler.meses === 1 ? "1 mes de alquiler generado" : `${alquiler.meses} meses de alquiler generados`}; el próximo se cumple el {fechaCorta(dia(alquiler.proximo))}.
              </p>
            ) : (
              <p className="text-cuerpo text-tinta-media">No paga alquiler · solo acarreo.</p>
            )}
          </>
        ) : tubo.estado === "baja" ? (
          <p className="text-cuerpo-l">Dado de baja{tubo.motivo_baja ? `: ${tubo.motivo_baja}` : "."}</p>
        ) : (
          <p className="text-cuerpo-l">
            {textoEstado(tubo.estado)} desde el {fechaCorta(new Date(tubo.desde))}.
          </p>
        )}
      </Card>

      {/* Tarjeta clara: la ficha de arriba ya es el bloque marino de la pantalla (ui.png, regla 2). */}
      <Card className="flex items-center gap-4">
        {tubo.ph_vence ? <PhStamp claro vence={dia(tubo.ph_vence)} /> : null}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="text-cuerpo font-bold">Prueba hidráulica</p>
          {tubo.ph_ultima && tubo.ph_vence ? (
            <>
              <p className="text-secundario text-tinta-media">
                Última: {fechaCorta(dia(tubo.ph_ultima))} · Próxima: {fechaCorta(dia(tubo.ph_vence))}
              </p>
              <PlazoBar ultima={dia(tubo.ph_ultima)} vence={dia(tubo.ph_vence)} hoy={dia(hoy)} avisoDias={avisoDias} claro />
              {faltanPh !== null && faltanPh < 0 && <p className="text-cuerpo font-bold text-peligro-texto">Vencida: no se puede entregar.</p>}
              {faltanPh !== null && faltanPh >= 0 && faltanPh <= avisoDias && (
                <p className="text-cuerpo font-bold text-alerta-texto">Por vencer: faltan {faltanPh} días.</p>
              )}
            </>
          ) : (
            <p className="text-secundario text-tinta-media">Sin fecha cargada.</p>
          )}
          {certificadoUrl && (
            <a href={certificadoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center gap-1.5 font-bold underline">
              <FileImage aria-hidden className="size-5" />
              Ver certificado
            </a>
          )}
        </div>
      </Card>

      {/* Con 0 vueltas los dos recuadros decían "0" y "—": no aportaban y empujaban todo para abajo. */}
      {vueltas > 0 && (
        // Uno debajo del otro si no entran (320 px con letra grande partía "promedio", QA 18/12 F-05).
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-3">
          <StatTile orden="arriba" cifra={vueltas} etiqueta={`Vueltas en ${hoy.slice(0, 4)}`} />
          <StatTile orden="arriba" cifra={promedioDias ?? "—"} etiqueta="Días promedio por cliente" />
        </div>
      )}

      {/* Solo si generó alquiler, y en claro: tres bloques oscuros seguidos pesaban mucho (QA 14/12).
          "Generado", no "cobrado": es lo que sumó a los cobros del mes; se cobra con la factura y el pago. */}
      {Number(alquilerAnio ?? 0) > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-tarjeta border border-divisor bg-tarjeta px-4.5 py-3.5">
          <span className="text-cuerpo">Alquiler generado en {hoy.slice(0, 4)}</span>
          <Money monto={Number(alquilerAnio ?? 0)} className="text-h2" />
        </div>
      )}

      <AccionesHoja tubo={{ id: tubo.id, codigo: tubo.codigo, gas: tubo.tipos_gas?.nombre ?? "", capacidad: tubo.capacidad, phUltima: tubo.ph_ultima, baja: tubo.estado === "baja", duenio }} clientes={(clientes ?? []).map((c) => ({ id: c.id, nombre: nm(c.nombre) }))} />

      {/* Lo que más se usa va antes del historial: abajo de todo quedaba tapado por 10 o 20 movimientos. */}
      <div className="flex flex-col gap-3">
        {tubo.estado !== "baja" && (
          <ButtonLink href={`/tubos/${tubo.id}/accion`} tamanio="L" ancho icono={<ScanLine aria-hidden />}>
            Registrar un movimiento
          </ButtonLink>
        )}
        <a href={`/api/tubos/${tubo.id}/etiqueta`} target="_blank" rel="noopener noreferrer" className="self-start">
          <span className="inline-flex min-h-12 items-center gap-2 text-cuerpo font-bold underline">
            <Printer aria-hidden className="size-5" />
            Imprimir etiqueta nueva
          </span>
        </a>
      </div>
      </div>

      <section className="flex min-w-0 flex-col gap-3" aria-labelledby="historial">
        <h2 id="historial" className="text-h2">Todo lo que le pasó</h2>
        <Timeline items={items.slice(0, HISTORIAL_VISIBLE)} />
        {items.length > HISTORIAL_VISIBLE && (
          <details>
            <summary className="inline-flex min-h-12 w-fit cursor-pointer items-center text-cuerpo font-bold underline decoration-2 underline-offset-4">
              {items.length - HISTORIAL_VISIBLE === 1 ? "Ver 1 movimiento más viejo" : `Ver los ${items.length - HISTORIAL_VISIBLE} movimientos más viejos`}
            </summary>
            <Timeline items={items.slice(HISTORIAL_VISIBLE)} continuacion className="mt-3" />
          </details>
        )}
        <LinkText href="/tubos" className="compu:self-start">Ver todos los tubos</LinkText>
      </section>
    </div>
  );
}

/**
 * "Volver" a donde se estaba: la ficha del cliente, Avisos o la lista de Tubos.
 * Los links a la ficha del tubo pasan `?desde=` (solo rutas internas).
 */
async function Volver({ searchParams }: { searchParams: PageProps<"/tubos/[id]">["searchParams"] }) {
  const desde = (await searchParams).desde;
  const destino = typeof desde === "string" ? destinoSeguro(desde) : "/tubos";
  const texto = destino.startsWith("/clientes/") ? "Cliente" : destino.startsWith("/avisos") ? "Avisos" : destino === "/tubos" || destino.startsWith("/tubos?") ? "Tubos" : "Volver";
  return <BackLink href={destino === "/" ? "/tubos" : destino} texto={texto} />;
}

/** Movimientos de la hoja de vida que se ven sin abrir "Ver los más viejos". */
const HISTORIAL_VISIBLE = 6;

export default function PaginaHojaDeVida({ params, searchParams }: PageProps<"/tubos/[id]">) {
  return (
    <>
      <Suspense fallback={<BackLink href="/tubos" texto="Tubos" />}>
        <Volver searchParams={searchParams} />
      </Suspense>
      <Suspense
        fallback={
          <div className="flex flex-col gap-4" aria-busy>
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-20 w-full" />
            <SkeletonLista filas={4} />
          </div>
        }
      >
        <Contenido params={params} />
      </Suspense>
    </>
  );
}
