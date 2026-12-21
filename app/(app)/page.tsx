import type { Metadata } from "next";
import { Suspense, type ReactElement, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import { Banknote, Bell, Upload, ChevronDown, ChevronRight, CircleAlert, Hourglass, CircleCheck, Clock, PackageOpen, Phone, Route, ScanLine, TriangleAlert } from "lucide-react";
import { DosColumnas } from "@/components/layout/AppShell";
import { EncabezadoCelu } from "@/components/layout/EncabezadoCelu";
import { MenuSesion } from "@/components/layout/MenuSesion";
import { AlertRow } from "@/components/ui/AlertRow";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { LinkText } from "@/components/ui/LinkText";
import { Skeleton, SkeletonLista } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { StatStrip } from "@/components/ui/StatStrip";
import { contarTubos } from "@/lib/conteo-tubos";
import { esquemaCamion, textoHecho } from "@/lib/camion";
import { StatusRow, type TonoFila } from "@/components/ui/StatusRow";
import { Money } from "@/components/ui/Texto";
import { leerAvisos, ORDEN_AVISOS, textoAviso, TONO_AVISO } from "@/lib/avisos";
import { cn } from "@/lib/cn";
import { esquemaCobro, mesPorDefecto } from "@/lib/cobro";
import { formatearDinero } from "@/lib/dinero";
import { fechaLarga, hora, hoyAr, ZONA_AR } from "@/lib/fechas";
import { LUGAR_MOVIMIENTO, TEXTO_MOVIMIENTO } from "@/lib/hoja-de-vida";
import { sesionActual, supabaseServidor, type Sesion } from "@/lib/supabase/servidor";
import { nombreParaMostrar } from "@/lib/nombre-cliente";

/** Nombre del cliente para mostrar (formato título, sin tocar el dato). */
const nm = <T extends string | null | undefined>(n: T): T => (n ? (nombreParaMostrar(n) as T) : n);

export const metadata: Metadata = { title: "Hoy" };

function saludo(ahora: Date): string {
  const h = Number(formatInTimeZone(ahora, ZONA_AR, "H"));
  return h < 13 ? "Buen día" : h < 20 ? "Buenas tardes" : "Buenas noches";
}

/** Botón grande "Escanear un tubo" (§9.2): tarjeta naranja con ícono blanco en cuadrado de 58 px. */
function BotonEscanear() {
  return (
    <Link
      href="/escanear"
      data-variant="primary"
      className="flex min-h-19 items-center gap-4 rounded-tarjeta bg-accion px-4 py-3 text-blanco shadow-accion transition-transform hover:bg-accion-hover active:translate-y-0.5"
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-boton-m bg-blanco/15">
        <ScanLine aria-hidden className="size-7.5" strokeWidth={2.4} />
      </span>
      <span className="min-w-0">
        <span className="block text-h2 font-extrabold">Escanear un tubo</span>
        <span className="block text-secundario">Apuntá la cámara a la etiqueta</span>
      </span>
    </Link>
  );
}

function FilaHoy({
  href,
  icono,
  titulo,
  bajada,
  extra,
  tono = "neutro",
}: {
  href: string;
  icono: ReactNode;
  titulo: string;
  bajada?: ReactNode;
  extra?: ReactNode;
  tono?: TonoFila;
}) {
  // Taller claro: franja del color del estado + ícono + palabra; el título no se corta nunca (QA 13/12).
  return (
    <li>
      <StatusRow href={href} tono={tono} icono={icono} titulo={titulo} bajada={bajada} extra={extra} />
    </li>
  );
}

/** Sin el teléfono del negocio, el remito y los mensajes salen sin él: se pide hasta que se cargue (QA 14/12). */
function AvisoTelefono() {
  return (
    <Link href="/configuracion/negocio" className="relative flex min-h-16 items-center gap-3 overflow-hidden rounded-tarjeta border border-divisor bg-tarjeta py-2.5 pr-4 pl-5 text-tinta">
      <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-alerta" />
      <Phone aria-hidden className="size-6 shrink-0 text-alerta-texto" />
      <span className="min-w-0 flex-1 text-cuerpo font-bold">Cargá el teléfono del negocio: sale en los remitos y los mensajes</span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </Link>
  );
}

/** Avisos como filas de una sola lista, del más grave al menos grave (QA 14/12: antes, tres estilos de tarjeta). */
function ListaAvisos({ avisos }: { avisos: ReturnType<typeof leerAvisos> }) {
  return (
    <ul className="divide-y divide-divisor overflow-hidden rounded-tarjeta border border-divisor bg-tarjeta">
      {avisos.map((a, i) => {
        const t = textoAviso(a, formatearDinero);
        const tono = TONO_AVISO[a.tipo];
        return (
          <li key={i}>
            <Link href="/avisos" className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-hover">
              <span aria-hidden className={cn("shrink-0 [&_svg]:size-6", tono === "peligro" ? "text-peligro-texto" : tono === "alerta" ? "text-alerta-texto" : "text-tinta-media")}>
                {tono === "peligro" ? <TriangleAlert /> : tono === "alerta" ? <Clock /> : <Hourglass />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block text-cuerpo font-bold", tono === "peligro" && "text-peligro-texto")}>{t.titulo}</span>
                {t.bajada && <span className="block text-secundario text-tinta-media">{t.bajada}</span>}
              </span>
              <ChevronRight aria-hidden className="size-5 shrink-0 text-tinta-suave" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

type Mov = { id: string; tipo: keyof typeof TEXTO_MOVIMIENTO; ocurrido_en: string; tubo_id: string; tubos: { codigo: string } | null; clientes: { nombre: string } | null };

function ListaMovimientos({ movs }: { movs: Mov[] }) {
  return (
    <ul className="divide-y divide-divisor">
      {movs.map((m) => (
        <li key={m.id} className="flex items-baseline gap-3 px-4 py-2.5">
          <span className="min-w-0 flex-1">
            <span className="block text-cuerpo">
              <span className="codigo font-bold">{m.tubos?.codigo}</span> · {TEXTO_MOVIMIENTO[m.tipo]}
            </span>
            {(nm(m.clientes?.nombre) ?? LUGAR_MOVIMIENTO[m.tipo]) && <span className="block text-secundario text-tinta-media">{nm(m.clientes?.nombre) ?? LUGAR_MOVIMIENTO[m.tipo]}</span>}
          </span>
          <span className="cifra shrink-0 text-secundario text-tinta-media">
            {formatInTimeZone(new Date(m.ocurrido_en), ZONA_AR, "dd/MM")} {hora(new Date(m.ocurrido_en))}
          </span>
        </li>
      ))}
    </ul>
  );
}

async function InicioDuenio({ sesion }: { sesion: Sesion }) {
  const supabase = await supabaseServidor();
  const hoy = hoyAr();
  const mesCobro = mesPorDefecto(hoy);
  const [{ data: tubos }, { data: paradas }, { data: pedidos }, { data: avisos }, { data: saldos }, { data: movs }, { data: cobroCrudo }, { data: cfg }] = await Promise.all([
    supabase.from("tubos").select("estado, ph_vence").neq("estado", "baja"),
    supabase.from("paradas").select("id, hecha, orden, cliente_id, destino, clientes(nombre)").eq("fecha", formatInTimeZone(new Date(), ZONA_AR, "yyyy-MM-dd")).order("orden"),
    supabase.from("pedidos").select("id, cliente_id, cantidad, clientes(nombre)").eq("tipo", "retiro").eq("hecho", false),
    supabase.from("v_avisos").select("*"),
    supabase.from("v_cliente_saldo").select("saldo").gt("saldo", 0),
    supabase.from("movimientos").select("id, tipo, ocurrido_en, tubo_id, tubos(codigo), clientes(nombre)").order("ocurrido_en", { ascending: false }).limit(8),
    supabase.rpc("cobro_mes", { p_anio: mesCobro.anio, p_mes: mesCobro.mes }),
    supabase.from("negocio_config").select("telefono").eq("id", 1).maybeSingle(),
  ]);
  // Un lleno con la prueba vencida sigue contando como lleno, y el recuadro aclara cuántos no se pueden
  // entregar. "Afuera" son solo los que están en recarga o prueba (QA 14/12: el mismo tubo no cuenta en dos lados).
  const conteo = contarTubos(tubos ?? [], hoy);
  const { llenos, llenosVencidos, afuera: recargaYPrueba, camion: enCamion } = conteo;
  // Lo que falta facturar del mes (Cobros › Alquiler del mes): clientes con importe y sin factura cargada.
  const cobro = esquemaCobro.safeParse(cobroCrudo);
  const aFacturar = cobro.success ? cobro.data.clientes.filter((c) => !c.facturado).reduce((a, c) => a + c.total, 0) : 0;
  const hechas = (paradas ?? []).filter((p) => p.hecha).length;
  const totalParadas = (paradas ?? []).length;
  const lista = leerAvisos(avisos ?? []);
  const deTipo = (t: string) => lista.filter((a) => a.tipo === t).length;
  const phVencidas = deTipo("ph_vencida");
  const phPorVencer = deTipo("ph_por_vencer");
  const pagosAConfirmar = deTipo("pago_a_confirmar");
  // Un parado de un cliente que ya está en el recorrido de hoy ya está atendido: no suma.
  const parados = lista.filter((a) => a.tipo === "parado" && !a.enRecorrido).length;
  const teDeben = (saldos ?? []).reduce((a, s) => a + Number(s.saldo), 0);
  // Benchmarking UX (Jobber): "Para hoy" es la única lista del Inicio. Lo que no tiene fila propia
  // (deudas vencidas, faltantes del camión, tandas, sin movimiento) va como "N avisos más" en el celu y en la
  // columna "Para atender" de la compu, que ya no repite nada de "Para hoy".
  const EN_PARA_HOY = ["ph_vencida", "ph_por_vencer", "pago_a_confirmar", "parado"];
  const paraAtender = ORDEN_AVISOS.flatMap((tipo) => (EN_PARA_HOY.includes(tipo) ? [] : lista.filter((a) => a.tipo === tipo && !a.enRecorrido)));
  const sinTelefono = !cfg?.telefono;
  const ahora = new Date();

  // Ordenado por urgencia: prueba vencida, pagos a confirmar, recorrido (y retiros pedidos), prueba por vencer,
  // tubos parados, plata.
  const filasHoy = (compu: boolean): ReactNode[] => {
    const filas: ReactNode[] = [];
    const vencidas = lista.filter((a) => a.tipo === "ph_vencida");
    const porVencer = lista.filter((a) => a.tipo === "ph_por_vencer");
    const proxima = (paradas ?? []).find((p) => !p.hecha);
    const deudores = (saldos ?? []).length;
    if (phVencidas > 0)
      filas.push(
        <FilaHoy
          key="vencida"
          href="/avisos?ver=prueba"
          icono={<CircleAlert />}
          tono="peligro"
          titulo={plural(phVencidas, "prueba vencida", "pruebas vencidas")}
          bajada={phVencidas === 1 && vencidas[0]?.codigo ? `${vencidas[0].codigo} · no se puede entregar` : "No se pueden entregar"}
        />,
      );
    if (pagosAConfirmar > 0) filas.push(<FilaHoy key="pagos" href="/cobros?ver=confirmar" icono={<Banknote />} tono="alerta" titulo={`${plural(pagosAConfirmar, "pago", "pagos")} a confirmar`} bajada="Los cargó el empleado" />);
    filas.push(
      <FilaHoy
        key="recorrido"
        href="/mapa?ver=recorrido"
        icono={<Route />}
        tono="marca"
        titulo={totalParadas ? `Recorrido: ${plural(totalParadas, "parada", "paradas")}` : "Armar el recorrido de hoy"}
        bajada={
          totalParadas
            ? `${hechas} ${hechas === 1 ? "hecha" : "hechas"}${proxima ? ` · próxima: ${nm(proxima.clientes?.nombre) ?? proxima.destino ?? ""}` : ""}`
            : undefined
        }
      />,
    );
    for (const p of pedidos ?? [])
      filas.push(<FilaHoy key={p.id} href={`/clientes/${p.cliente_id}`} icono={<PackageOpen />} tono="retiro" titulo={`Retirar ${plural(p.cantidad, "tubo", "tubos")} en ${nm(p.clientes?.nombre) ?? "un cliente"}`} bajada="Lo pidió por teléfono" />);
    if (phPorVencer > 0)
      filas.push(
        <FilaHoy
          key="porvencer"
          href="/avisos?ver=prueba"
          icono={<TriangleAlert />}
          tono="alerta"
          titulo={`${plural(phPorVencer, "prueba", "pruebas")} por vencer`}
          bajada={phPorVencer === 1 && porVencer[0]?.codigo ? `${porVencer[0].codigo} · en ${plural(porVencer[0].dias, "día", "días")}` : undefined}
        />,
      );
    if (parados > 0) filas.push(<FilaHoy key="parados" href="/avisos?ver=parado" icono={<Clock />} tono="alerta" titulo={plural(parados, "tubo parado", "tubos parados")} bajada="En clientes, sin moverse" />);
    if (!compu && paraAtender.length > 0) filas.push(<FilaHoy key="mas" href="/avisos" icono={<Bell />} titulo={plural(paraAtender.length, "aviso más", "avisos más")} />);
    if (teDeben > 0)
      filas.push(
        <FilaHoy key="deben" href="/cobros?ver=deben" icono={<Banknote />} tono="peligro" titulo="Te deben" bajada={plural(deudores, "cliente", "clientes")} extra={<Money monto={teDeben} tamanio="fila" />} />,
      );
    else if (aFacturar > 0) filas.push(<FilaHoy key="facturar" href="/cobros" icono={<Banknote />} tono="ok" titulo="Para facturar" bajada="Alquiler del mes" extra={<Money monto={aFacturar} tamanio="fila" />} />);
    return filas;
  };
  // Nada urgente: solo el recorrido por armar o hecho.
  const todoEnOrden = phVencidas + pagosAConfirmar + phPorVencer + parados + (pedidos ?? []).length + paraAtender.length === 0 && teDeben === 0 && aFacturar === 0;

  // Se dibuja dos veces (celu y compu): cada una con su id, para que el título no se repita (WCAG 4.1.2).
  const paraHoy = (id: string, compu: boolean) => {
    const filas = filasHoy(compu);
    // En el celu, como mucho 4 filas (de 64 px, con bajada) para que "Para hoy" entre sin scroll en 375 × 667:
    // el resto, en Avisos (Taller claro, 01-inicio).
    // La fila de la plata (te deben / para facturar) es la última y siempre queda.
    const plata = teDeben > 0 || aFacturar > 0 ? filas.slice(-1) : [];
    const resto = plata.length ? filas.slice(0, -1) : filas;
    const visibles =
      !compu && filas.length > 4
        ? [
            ...resto.slice(0, 2),
            // Dice qué son (auditoría UX 20/12: "2 cosas más para revisar" no decía nada).
            <FilaHoy
              key="resto"
              href="/avisos"
              icono={<Bell />}
              titulo={plural(resto.length - 2, "aviso más", "avisos más")}
              bajada={
                // Un renglón: "Para hoy" tiene que entrar sin scroll en 375 × 667.
                <span className="line-clamp-1">
                  {resto
                    .slice(2)
                    .map((f) => (f as ReactElement<{ titulo: string }>).props.titulo)
                    .join(" · ")}
                </span>
              }
            />,
            ...plata,
          ]
        : filas;
    return (
      <section aria-labelledby={id} className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id={id} className="text-h2">
            Para hoy
          </h2>
        </div>
        <ul className="divide-y divide-divisor overflow-hidden rounded-tarjeta border border-divisor bg-tarjeta">
          {todoEnOrden && (
            <li>
              <StatusRow tono="ok" icono={<CircleCheck />} titulo="Todo en orden por hoy" tituloTono />
            </li>
          )}
          {visibles}
        </ul>
      </section>
    );
  };

  const { total } = conteo;
  // Tiles más bajos en el celu (Tarea 4): misma letra, menos aire.
  const bajo = "gap-0 px-2.5 py-1";
  // Todos los recuadros iguales: "Clientes" en oscuro parecía elegido (QA 13/12). En celus de menos de 360 px
  // o con letra grande en uno chico, 2 × 2 para no partir palabras.
  const tiles = (compu: boolean) => (
    <div
      className={cn(
        "grid gap-2.5",
        // En fila de a cuatro con etiquetas cortas, para que "Tus tubos" entre arriba del menú (QA 14/12: en 2 × 2
        // quedaba tapado). En celus de menos de 360 px o con letra grande en uno chico, 2 × 2.
        compu ? "grid-cols-6" : "grid-cols-5 max-[26.875rem]:grid-cols-2",
      )}
    >
      <StatTile href="/tubos?filtro=cliente" tono="info" cifra={conteo.clientes} etiqueta="En clientes" orden={compu ? "arriba" : "abajo"} className={compu ? undefined : bajo} />
      <StatTile
        href="/tubos?filtro=galpon_lleno" tono="ok"
        cifra={
          // En el celu, al lado de la cifra (un renglón más tapaba "Tus tubos" con el menú); en la compu, abajo.
          !compu && llenosVencidos ? (
            <span className="inline-flex items-baseline gap-1.5">
              {llenos}
              <span className="inline-flex items-center gap-0.5 text-minimo font-bold text-peligro-texto">
                <TriangleAlert aria-hidden className="size-4" />
                {llenosVencidos}
                <span className="sr-only">{` no se ${llenosVencidos === 1 ? "puede" : "pueden"} entregar`}</span>
              </span>
            </span>
          ) : (
            llenos
          )
        }
        etiqueta="Llenos"
        detalle={compu && llenosVencidos ? `${llenosVencidos} no se ${llenosVencidos === 1 ? "puede" : "pueden"} entregar` : undefined}
        orden={compu ? "arriba" : "abajo"}
        className={compu ? undefined : bajo}
      />
      <StatTile href="/tubos?filtro=galpon_vacio" tono="alerta" cifra={conteo.vacios} etiqueta="Vacíos" orden={compu ? "arriba" : "abajo"} className={compu ? undefined : bajo} />
      <StatTile href="/tubos?filtro=fuera" tono="retiro" cifra={recargaYPrueba} etiqueta="Recarga y prueba" orden={compu ? "arriba" : "abajo"} className={compu ? undefined : bajo} />
      <StatTile href="/tubos?filtro=camion" tono="marca" cifra={enCamion} etiqueta="Camión" orden={compu ? "arriba" : "abajo"} className={compu ? undefined : bajo} />
      {compu && <StatTile href="/cobros?ver=deben" cifra={formatearDinero(teDeben)} etiqueta="Te deben" orden="arriba" />}
    </div>
  );

  return (
    <>
      {/* Celu */}
      <div data-inicio-celu className="flex flex-col gap-5 compu:hidden">
        {/* Taller claro (dic-2026): sin franja azul. Marca y Menú arriba; saludo de 28 px; un solo bloque naranja. */}
        <div className="flex flex-col gap-3">
          <EncabezadoCelu
            accion={
              <div className="flex shrink-0 items-center gap-2">
                <Suspense fallback={null}>
                  <MenuSesion />
                </Suspense>
              </div>
            }
          />
          <div>
            {/* En celus bajos (barra del navegador visible) la fecha no va: "Para hoy" tiene que entrar sin scroll. */}
            <p className="text-cuerpo text-tinta-suave first-letter:uppercase [@media(max-height:700px)]:hidden">{fechaLarga(ahora)}</p>
            <h1 className="text-display">
              {saludo(ahora)}, {sesion.nombre.split(" ")[0]}.
            </h1>
          </div>
          <BotonEscanear />
        </div>
        {paraHoy("para-hoy-celu", false)}
        <section data-inicio-ultimo aria-labelledby="tus-tubos" className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="tus-tubos" className="text-h2">
              Tus tubos · {total}
            </h2>
            <LinkText href="/tubos">Ver todos</LinkText>
          </div>
          <StatStrip
            etiqueta="Tus tubos por lugar"
            items={[
              { cifra: conteo.clientes, etiqueta: "Clientes", href: "/tubos?filtro=cliente" },
              {
                cifra: llenos,
                etiqueta: "Llenos",
                href: "/tubos?filtro=galpon_lleno",
                aviso: llenosVencidos ? (
                  <span className="inline-flex items-center gap-0.5 text-minimo font-bold text-peligro-texto">
                    <TriangleAlert aria-hidden className="size-4" />
                    {llenosVencidos}
                    <span className="sr-only">{` no se ${llenosVencidos === 1 ? "puede" : "pueden"} entregar`}</span>
                  </span>
                ) : undefined,
              },
              { cifra: conteo.vacios, etiqueta: "Vacíos", href: "/tubos?filtro=galpon_vacio" },
              // "Recarga y prueba" ocupaba dos renglones y desalineaba la fila (auditoría UX 20/12).
              { cifra: recargaYPrueba, etiqueta: "Afuera", href: "/tubos?filtro=fuera" },
              { cifra: enCamion, etiqueta: "Camión", href: "/tubos?filtro=camion" },
            ]}
          />
        </section>
        {sinTelefono && <AvisoTelefono />}
        {(movs ?? []).length === 0 ? null : (
          <details className="group overflow-hidden rounded-tarjeta border border-divisor bg-tarjeta">
            <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 px-4 text-cuerpo-l font-bold [&::-webkit-details-marker]:hidden">
              <h2 id="ultimos-celu" className="text-cuerpo-l">Últimos movimientos</h2>
              <ChevronDown aria-hidden className="size-6 shrink-0 text-tinta-media transition-transform group-open:rotate-180 motion-reduce:transition-none" />
            </summary>
            <div className="border-t border-divisor">
              <ListaMovimientos movs={movs ?? []} />
            </div>
          </details>
        )}
      </div>

      {/* Compu (desde 1024 px). Hasta 1023, tablets incluidas, el del celu: es el más completo (QA 13/12). */}
      <div className="hidden flex-col gap-6 compu:flex">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-h1-compu">
              {saludo(ahora)}, {sesion.nombre.split(" ")[0]}.
            </h1>
            <p className="text-cuerpo-l text-tinta-media">así están tus tubos hoy · {fechaLarga(ahora)}</p>
          </div>
          <ButtonLink href="/escanear" tamanio="L" icono={<ScanLine aria-hidden />}>
            Registrar un movimiento
          </ButtonLink>
        </div>
        {tiles(true)}
        <DosColumnas
          principal={
            <>
              <section aria-labelledby="para-atender" className="flex flex-col gap-3">
                <h2 id="para-atender" className="text-h2">
                  Para atender
                </h2>
                {sinTelefono && <AvisoTelefono />}
                {paraAtender.length === 0 ? (
                  <AlertRow tono="ok" titulo="Nada más para atender" />
                ) : (
                  <ListaAvisos avisos={paraAtender.slice(0, 6)} />
                )}
              </section>
              <section aria-labelledby="ultimos" className="flex flex-col gap-3">
                <h2 id="ultimos" className="text-h2">
                  Últimos movimientos
                </h2>
                <div className="overflow-x-auto rounded-tarjeta border border-divisor bg-tarjeta">
                  <table className="w-full text-left text-cuerpo">
                    <thead className="text-secundario text-tinta-media">
                      <tr>
                        <th className="px-4 py-3 font-bold">Hora</th>
                        <th className="px-4 py-3 font-bold">Tubo</th>
                        <th className="px-4 py-3 font-bold">Qué pasó</th>
                        <th className="px-4 py-3 font-bold">Dónde quedó</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-divisor">
                      {(movs ?? []).map((m) => (
                        // Fila que se toca: abre el tubo (el link del código cubre toda la fila).
                        <tr key={m.id} className="relative cursor-pointer hover:bg-hover">
                          <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                            {formatInTimeZone(new Date(m.ocurrido_en), ZONA_AR, "dd/MM")} {hora(new Date(m.ocurrido_en))}
                          </td>
                          <td className="codigo px-4 py-0.5 font-bold">
                            <Link href={`/tubos/${m.tubo_id}`} className="inline-flex min-h-11 items-center after:absolute after:inset-0 hover:underline">
                              {m.tubos?.codigo}
                            </Link>
                          </td>
                          <td className="px-4 py-3">{TEXTO_MOVIMIENTO[m.tipo]}</td>
                          <td className="px-4 py-3">{nm(m.clientes?.nombre) ?? LUGAR_MOVIMIENTO[m.tipo] ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          }
          costado={
            <>
              {paraHoy("para-hoy", true)}
              <section aria-labelledby="recorrido-hoy" className="flex flex-col gap-2">
                <h2 id="recorrido-hoy" className="text-h2">
                  Recorrido de hoy
                </h2>
                {(paradas ?? []).length === 0 ? (
                  <div className="flex flex-col items-start gap-3 rounded-tarjeta border border-divisor bg-tarjeta p-4">
                    <p className="text-cuerpo text-tinta-media">Todavía no hay paradas para hoy.</p>
                    <ButtonLink href="/mapa?ver=recorrido" variante="outline" tamanio="M" icono={<Route aria-hidden />}>
                      Armar recorrido
                    </ButtonLink>
                  </div>
                ) : (
                  <ol className="flex flex-col gap-1.5">
                    {(paradas ?? []).map((p, i) => (
                      <li key={p.id} className={cn("flex gap-2 text-cuerpo", p.hecha && "text-tinta-suave line-through")}>
                        <span className="cifra font-bold">{i + 1}.</span>
                        {nm(p.clientes?.nombre) ?? p.destino}
                      </li>
                    ))}
                  </ol>
                )}
                {(paradas ?? []).length > 0 && (
                  <LinkText href="/mapa?ver=recorrido" className="self-start">
                    Ver el recorrido
                  </LinkText>
                )}
              </section>
            </>
          }
        />
      </div>
    </>
  );
}

async function InicioEmpleado({ sesion }: { sesion: Sesion }) {
  const supabase = await supabaseServidor();
  const hoy = formatInTimeZone(new Date(), ZONA_AR, "yyyy-MM-dd");
  const [{ data: paradas }, { data: crudoCamion }] = await Promise.all([
    supabase.from("paradas").select("id, hecha, cliente_id, destino").eq("fecha", hoy).order("orden"),
    supabase.rpc("estado_camion"),
  ]);
  const ids = (paradas ?? []).flatMap((p) => (p.cliente_id ? [p.cliente_id] : []));
  const { data: clientes } = ids.length ? await supabase.from("v_cliente_publico").select("id, nombre, direccion").in("id", ids) : { data: [] };
  const porId = new Map((clientes ?? []).map((c) => [c.id, c]));
  const camion = esquemaCamion.safeParse(crudoCamion);
  const arriba = camion.success ? camion.data.arriba : [];
  const hechoHoy = camion.success ? camion.data.hoy : [];
  const llenosArriba = arriba.filter((t) => t.lleno).length;
  const vaciosArriba = arriba.length - llenosArriba;
  const hechas = (paradas ?? []).filter((p) => p.hecha).length;
  const ahora = new Date();
  const nombre = sesion.nombre.split(" ")[0];

  const entregas = (
    <section aria-labelledby="entregas-hoy" className="flex flex-col gap-2 compu:gap-3">
      <h2 id="entregas-hoy" className="text-h2">
        Tus entregas de hoy
      </h2>
      {(paradas ?? []).length === 0 ? (
        // Sin botón: "Escanear un tubo" ya está arriba y en la barra (auditoría UX 20/12).
        <EmptyState titulo="Sin entregas anotadas" bajada="Cuando el dueño arme el recorrido, aparecen acá." />
      ) : (
        <ol className="divide-y divide-divisor overflow-hidden rounded-tarjeta border border-divisor bg-tarjeta">
          {(paradas ?? []).map((p, i) => {
            const c = p.cliente_id ? porId.get(p.cliente_id) : null;
            const contenido = (
              <>
                <span className="cifra flex size-9 shrink-0 items-center justify-center rounded-full bg-tinta text-cuerpo font-bold text-tarjeta">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-cuerpo-l font-bold", p.hecha && "line-through")}>{nm(c?.nombre) ?? p.destino}</span>
                  {c?.direccion && <span className="block text-secundario text-tinta-media">{c.direccion}</span>}
                </span>
                {p.hecha && <span className="text-secundario font-bold text-ok-texto">Hecha</span>}
              </>
            );
            return (
              <li key={p.id}>
                {p.cliente_id ? (
                  <Link href={`/clientes/${p.cliente_id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-hover">
                    {contenido}
                  </Link>
                ) : (
                  <div className="flex min-h-16 items-center gap-3 px-4 py-3">{contenido}</div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );

  return (
    <>
      {/* Celu (hasta 1023 px): como siempre. */}
      <div className="flex flex-col gap-4 compu:hidden">
        <EncabezadoCelu
          accion={
            <div className="flex shrink-0 items-center gap-2">
              <Suspense fallback={null}>
                <MenuSesion />
              </Suspense>
            </div>
          }
        />
        <div>
          <p className="text-cuerpo text-tinta-suave first-letter:uppercase">{fechaLarga(ahora)}</p>
          <h1 className="text-display">
            {saludo(ahora)}, {nombre}.
          </h1>
        </div>
        <BotonEscanear />
        {entregas}
        <ButtonLink href="/clientes?para=pago" variante="outline" tamanio="L" ancho icono={<Banknote aria-hidden />}>
          Cargar un pago
        </ButtonLink>
      </div>

      {/* Compu: el mismo armado que el Inicio del dueño, con lo que hace el empleado (21/12). */}
      <div className="hidden flex-col gap-6 compu:flex">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-h1-compu">
              {saludo(ahora)}, {nombre}.
            </h1>
            <p className="text-cuerpo-l text-tinta-media">tu día · {fechaLarga(ahora)}</p>
          </div>
          <ButtonLink href="/escanear" tamanio="L" icono={<ScanLine aria-hidden />}>
            Registrar un movimiento
          </ButtonLink>
        </div>
        <div className="grid grid-cols-4 gap-2.5">
          <StatTile href="/camion" tono="marca" cifra={llenosArriba} etiqueta="Llenos en el camión" orden="arriba" />
          <StatTile href="/camion" tono="alerta" cifra={vaciosArriba} etiqueta="Vacíos levantados" orden="arriba" />
          <StatTile tono="info" cifra={`${hechas} de ${(paradas ?? []).length}`} etiqueta="Entregas de hoy" orden="arriba" />
          <StatTile href="/camion" tono="ok" cifra={hechoHoy.length} etiqueta="Movimientos de hoy" orden="arriba" />
        </div>
        <DosColumnas
          principal={
            <>
              {entregas}
              <section aria-labelledby="hecho-hoy" className="flex flex-col gap-3">
                <h2 id="hecho-hoy" className="text-h2">
                  Lo que hiciste hoy
                </h2>
                {hechoHoy.length === 0 ? (
                  <p className="rounded-tarjeta border border-divisor bg-tarjeta p-4 text-cuerpo text-tinta-media">
                    Todavía no registraste nada hoy. Cada tubo que entregues o retires aparece acá.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-tarjeta border border-divisor bg-tarjeta">
                    <table className="w-full text-left text-cuerpo">
                      <thead className="text-secundario text-tinta-media">
                        <tr>
                          <th className="px-4 py-3 font-bold">Hora</th>
                          <th className="px-4 py-3 font-bold">Tubo</th>
                          <th className="px-4 py-3 font-bold">Qué hiciste</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-divisor">
                        {hechoHoy.map((m) => (
                          <tr key={m.id}>
                            <td className="px-4 py-3 whitespace-nowrap tabular-nums">{hora(new Date(m.ocurrido_en))}</td>
                            <td className="codigo px-4 py-3 font-bold">{m.codigo}</td>
                            <td className="px-4 py-3">{textoHecho(m.tipo, m.cliente)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          }
          costado={
            <>
              <section aria-labelledby="tu-camion" className="flex flex-col gap-3">
                <h2 id="tu-camion" className="text-h2">
                  Tu camión
                </h2>
                <div className="flex flex-col items-start gap-3 rounded-tarjeta border border-divisor bg-tarjeta p-4">
                  <p className="text-cuerpo text-tinta-media">
                    {arriba.length === 0 ? "Está vacío. Cargá los llenos para salir." : `Llevás ${plural(llenosArriba, "lleno", "llenos")} y ${plural(vaciosArriba, "vacío", "vacíos")} arriba.`}
                  </p>
                  <ButtonLink href="/camion/cargar" variante="outline" tamanio="M" icono={<Upload aria-hidden />}>
                    Cargar tubos al camión
                  </ButtonLink>
                  <LinkText href="/camion">Ver tu camión</LinkText>
                </div>
              </section>
              <section aria-labelledby="cobrar" className="flex flex-col gap-3">
                <h2 id="cobrar" className="text-h2">
                  Cobrar
                </h2>
                <div className="flex flex-col items-start gap-3 rounded-tarjeta border border-divisor bg-tarjeta p-4">
                  <p className="text-cuerpo text-tinta-media">Si un cliente te paga, anotalo con la foto del comprobante. El dueño lo confirma.</p>
                  <ButtonLink href="/clientes?para=pago" variante="outline" tamanio="M" icono={<Banknote aria-hidden />}>
                    Cargar un pago
                  </ButtonLink>
                </div>
              </section>
            </>
          }
        />
      </div>
    </>
  );
}

async function Contenido() {
  const sesion = await sesionActual();
  if (!sesion) redirect("/login");
  return sesion.rol === "duenio" ? <InicioDuenio sesion={sesion} /> : <InicioEmpleado sesion={sesion} />;
}

export default function Inicio() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4">
          <Skeleton className="h-24 w-full" />
          <SkeletonLista filas={4} />
        </div>
      }
    >
      <Contenido />
    </Suspense>
  );
}
