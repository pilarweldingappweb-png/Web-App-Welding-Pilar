import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import { Banknote, ChevronRight, ChevronsRight, CircleCheck, Clock, PackageOpen, Phone, Route, ScanLine, TriangleAlert } from "lucide-react";
import { DosColumnas } from "@/components/layout/AppShell";
import { EncabezadoCelu } from "@/components/layout/EncabezadoCelu";
import { BotonLetraGrande } from "@/components/layout/LetraGrande";
import { MenuSesion } from "@/components/layout/MenuSesion";
import { AlertRow } from "@/components/ui/AlertRow";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { LinkText } from "@/components/ui/LinkText";
import { Skeleton, SkeletonLista } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { leerAvisos, ORDEN_AVISOS, textoAviso, TONO_AVISO } from "@/lib/avisos";
import { cn } from "@/lib/cn";
import { esquemaCobro, mesPorDefecto } from "@/lib/cobro";
import { formatearDinero } from "@/lib/dinero";
import { fechaLarga, hora, hoyAr, ZONA_AR } from "@/lib/fechas";
import { LUGAR_MOVIMIENTO, TEXTO_MOVIMIENTO } from "@/lib/hoja-de-vida";
import { sesionActual, supabaseServidor, type Sesion } from "@/lib/supabase/servidor";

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
      className="flex items-center gap-4 rounded-tarjeta bg-accion px-4 py-1.5 text-blanco shadow-accion transition-transform hover:bg-accion-hover active:translate-y-0.5"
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

function FilaHoy({ href, icono, titulo, tono = "neutro" }: { href: string; icono: ReactNode; titulo: string; tono?: "neutro" | "peligro" | "alerta" }) {
  return (
    <li>
      <Link
        href={href}
        className={cn(
          "flex min-h-12 items-center gap-3 px-4 py-2 hover:bg-hover",
          tono === "peligro" && "text-peligro-texto",
          tono === "alerta" && "text-alerta-texto",
        )}
      >
        {/* Rediseño 15/12: ícono en un cuadradito de color (32 px: la fila sigue de 48). */}
        <span
          aria-hidden
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-boton-s [&_svg]:size-5",
            tono === "peligro" ? "bg-peligro-bg text-peligro" : tono === "alerta" ? "bg-alerta-bg text-alerta-texto" : "bg-info-bg text-info",
          )}
        >
          {icono}
        </span>
        {/* Si no entra, baja de renglón: nunca "…" (QA 13/12, celus chicos y letra grande). */}
        <span className="min-w-0 flex-1 text-cuerpo font-bold">{titulo}</span>
        <ChevronRight aria-hidden className="size-5 shrink-0 text-tinta-suave" />
      </Link>
    </li>
  );
}

/** Sin el teléfono del negocio, el remito y los mensajes salen sin él: se pide hasta que se cargue (QA 14/12). */
function AvisoTelefono() {
  return (
    <Link href="/configuracion/negocio" className="mt-4 flex min-h-14 items-center gap-3 rounded-tarjeta border-[1.5px] border-alerta bg-alerta-bg px-4 py-2.5 text-alerta-texto compu:mt-0">
      <Phone aria-hidden className="size-6 shrink-0" />
      <span className="min-w-0 flex-1 text-cuerpo font-bold">Cargá el teléfono del negocio: sale en los remitos y los mensajes</span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </Link>
  );
}

/** Avisos como filas de una sola lista, del más grave al menos grave (QA 14/12: antes, tres estilos de tarjeta). */
function ListaAvisos({ avisos }: { avisos: ReturnType<typeof leerAvisos> }) {
  return (
    <ul className="divide-y divide-divisor overflow-hidden rounded-tarjeta border border-borde shadow-tarjeta bg-tarjeta">
      {avisos.map((a, i) => {
        const t = textoAviso(a, formatearDinero);
        const tono = TONO_AVISO[a.tipo];
        return (
          <li key={i}>
            <Link href="/avisos" className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-hover">
              <span aria-hidden className={cn("shrink-0 [&_svg]:size-6", tono === "peligro" ? "text-peligro-texto" : tono === "alerta" ? "text-alerta-texto" : "text-tinta-media")}>
                {tono === "peligro" ? <TriangleAlert /> : tono === "alerta" ? <Clock /> : <ChevronsRight />}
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

type Mov = { id: string; tipo: keyof typeof TEXTO_MOVIMIENTO; ocurrido_en: string; tubos: { codigo: string } | null; clientes: { nombre: string } | null };

function ListaMovimientos({ movs }: { movs: Mov[] }) {
  return (
    <ul className="divide-y divide-divisor overflow-hidden rounded-tarjeta border border-borde shadow-tarjeta bg-tarjeta">
      {movs.map((m) => (
        <li key={m.id} className="flex items-baseline gap-3 px-4 py-2.5">
          <span className="min-w-0 flex-1">
            <span className="block text-cuerpo">
              <span className="codigo font-bold">{m.tubos?.codigo}</span> · {TEXTO_MOVIMIENTO[m.tipo]}
            </span>
            {(m.clientes?.nombre ?? LUGAR_MOVIMIENTO[m.tipo]) && <span className="block text-secundario text-tinta-media">{m.clientes?.nombre ?? LUGAR_MOVIMIENTO[m.tipo]}</span>}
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
    supabase.from("movimientos").select("id, tipo, ocurrido_en, tubos(codigo), clientes(nombre)").order("ocurrido_en", { ascending: false }).limit(8),
    supabase.rpc("cobro_mes", { p_anio: mesCobro.anio, p_mes: mesCobro.mes }),
    supabase.from("negocio_config").select("telefono").eq("id", 1).maybeSingle(),
  ]);
  const cuenta = (e: string) => (tubos ?? []).filter((t) => t.estado === e).length;
  // Un lleno con la prueba vencida sigue contando como lleno, y el recuadro aclara cuántos no se pueden
  // entregar. "Recarga y prueba" son solo los que están afuera (QA 14/12: el mismo tubo no cuenta en dos lados).
  const llenoVencido = (t: { estado: string; ph_vence: string | null }) => t.estado === "galpon_lleno" && t.ph_vence !== null && t.ph_vence < hoy;
  const llenos = cuenta("galpon_lleno");
  const llenosVencidos = (tubos ?? []).filter(llenoVencido).length;
  const recargaYPrueba = cuenta("recarga") + cuenta("prueba");
  const enCamion = cuenta("camion");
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
    if (phVencidas > 0) filas.push(<FilaHoy key="vencida" href="/avisos?ver=prueba" icono={<TriangleAlert />} tono="peligro" titulo={`${plural(phVencidas, "prueba vencida", "pruebas vencidas")}`} />);
    if (pagosAConfirmar > 0) filas.push(<FilaHoy key="pagos" href="/cobros?ver=confirmar" icono={<Banknote />} tono="alerta" titulo={`${plural(pagosAConfirmar, "pago", "pagos")} a confirmar`} />);
    filas.push(
      <FilaHoy
        key="recorrido"
        href="/recorrido"
        icono={<Route />}
        titulo={totalParadas ? `Recorrido de hoy: ${plural(totalParadas, "parada", "paradas")} · ${hechas} ${hechas === 1 ? "hecha" : "hechas"}` : "Armar el recorrido de hoy"}
      />,
    );
    for (const p of pedidos ?? [])
      filas.push(<FilaHoy key={p.id} href={`/clientes/${p.cliente_id}`} icono={<PackageOpen />} titulo={`Retirar ${plural(p.cantidad, "tubo", "tubos")} en ${p.clientes?.nombre ?? "un cliente"}`} />);
    if (phPorVencer > 0) filas.push(<FilaHoy key="porvencer" href="/avisos?ver=prueba" icono={<Clock />} tono="alerta" titulo={`${plural(phPorVencer, "prueba", "pruebas")} por vencer`} />);
    if (parados > 0) filas.push(<FilaHoy key="parados" href="/avisos?ver=parado" icono={<Clock />} tono="alerta" titulo={plural(parados, "tubo parado", "tubos parados")} />);
    if (!compu && paraAtender.length > 0) filas.push(<FilaHoy key="mas" href="/avisos" icono={<ChevronsRight />} titulo={plural(paraAtender.length, "aviso más", "avisos más")} />);
    if (teDeben > 0) filas.push(<FilaHoy key="deben" href="/cobros?ver=deben" icono={<Banknote />} tono="peligro" titulo={`Te deben ${formatearDinero(teDeben)}`} />);
    else if (aFacturar > 0) filas.push(<FilaHoy key="facturar" href="/cobros" icono={<Banknote />} titulo={`A facturar: ${formatearDinero(aFacturar)}`} />);
    return filas;
  };
  // Nada urgente: solo el recorrido por armar o hecho.
  const todoEnOrden = phVencidas + pagosAConfirmar + phPorVencer + parados + (pedidos ?? []).length + paraAtender.length === 0 && teDeben === 0 && aFacturar === 0;

  // Se dibuja dos veces (celu y compu): cada una con su id, para que el título no se repita (WCAG 4.1.2).
  const paraHoy = (id: string, compu: boolean) => {
    const filas = filasHoy(compu);
    // En el celu, como mucho 6 filas para que "Para hoy" entre sin scroll en 375 × 667: el resto, en Avisos.
    const visibles = !compu && filas.length > 6 ? [...filas.slice(0, 5), <FilaHoy key="resto" href="/avisos" icono={<ChevronsRight />} titulo={`${filas.length - 5} cosas más para revisar`} />] : filas;
    return (
      <section aria-labelledby={id} className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id={id} className="text-h2">
            Para hoy
          </h2>
        </div>
        <ul className="divide-y divide-divisor overflow-hidden rounded-tarjeta border border-borde shadow-tarjeta bg-tarjeta">
          {todoEnOrden && (
            <li className="flex min-h-12 items-center gap-3 px-4 py-2 text-ok-texto">
              <CircleCheck aria-hidden className="size-6 shrink-0" />
              <span className="text-cuerpo font-bold">Todo en orden por hoy</span>
            </li>
          )}
          {visibles}
        </ul>
      </section>
    );
  };

  const total = (tubos ?? []).length;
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
      <StatTile href="/tubos?filtro=cliente" tono="info" cifra={cuenta("cliente")} etiqueta="En clientes" orden={compu ? "arriba" : "abajo"} className={compu ? undefined : bajo} />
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
      <StatTile href="/tubos?filtro=galpon_vacio" tono="alerta" cifra={cuenta("galpon_vacio")} etiqueta="Vacíos" orden={compu ? "arriba" : "abajo"} className={compu ? undefined : bajo} />
      <StatTile href="/tubos?filtro=fuera" tono="retiro" cifra={recargaYPrueba} etiqueta={compu ? "En recarga o prueba" : "Afuera"} orden={compu ? "arriba" : "abajo"} className={compu ? undefined : bajo} />
      <StatTile href="/camion" tono="marca" cifra={enCamion} etiqueta="Camión" orden={compu ? "arriba" : "abajo"} className={compu ? undefined : bajo} />
      {compu && <StatTile href="/cobros?ver=deben" cifra={formatearDinero(teDeben)} etiqueta="Te deben" orden="arriba" />}
    </div>
  );

  return (
    <>
      {/* Celu */}
      <div data-inicio-celu className="flex flex-col gap-1.5 compu:hidden">
        {/* Rediseño 15/12: franja azul marino arriba (como Jobber) y "Escanear" montado sobre el borde. */}
        <div className="superficie-oscura -mx-5 -mt-[max(0.75rem,env(safe-area-inset-top))] bg-marca-oscuro px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-10 text-blanco">
          <EncabezadoCelu
            oscuro
            accion={
              <div className="flex shrink-0 items-center gap-2">
                <BotonLetraGrande claro />
                <Suspense fallback={null}>
                  <MenuSesion claro />
                </Suspense>
              </div>
            }
          />
          {/* Letras un poco más juntas: "Buenas noches, Rubén." entra en un renglón a 390 px y el Inicio no hace scroll. */}
          <h1 className="mt-2 text-display tracking-[-0.035em]">
            {saludo(ahora)}, {sesion.nombre.split(" ")[0]}.
          </h1>
          {/* En celus bajos (barra del navegador visible) la fecha no va: "Para hoy" tiene que entrar sin scroll. */}
          <p className="text-cuerpo text-sobre-oscuro-suave first-letter:uppercase [@media(max-height:700px)]:hidden">{fechaLarga(ahora)}</p>
        </div>
        <div className="-mt-8">
          <BotonEscanear />
        </div>
        {paraHoy("para-hoy-celu", false)}
        <section data-inicio-ultimo aria-labelledby="tus-tubos" className="flex flex-col gap-1">
          <h2 id="tus-tubos" className="text-h2">
            Tus tubos: {total}
          </h2>
          {tiles(false)}
        </section>
        {sinTelefono && <AvisoTelefono />}
        <section aria-labelledby="ultimos-celu" className="mt-4 flex flex-col gap-2">
          <h2 id="ultimos-celu" className="text-h2">
            Últimos movimientos
          </h2>
          {(movs ?? []).length === 0 ? (
            <p className="text-cuerpo text-tinta-media">Todavía no hay movimientos.</p>
          ) : (
            <>
              <ListaMovimientos movs={(movs ?? []).slice(0, 3)} />
              {(movs ?? []).length > 3 && (
                <details className="group flex flex-col gap-2">
                  <summary className="inline-flex min-h-12 cursor-pointer list-none items-center gap-1.5 self-start text-cuerpo font-bold underline underline-offset-4 group-open:hidden">
                    Ver todos
                  </summary>
                  <ListaMovimientos movs={(movs ?? []).slice(3)} />
                </details>
              )}
            </>
          )}
        </section>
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
                <div className="overflow-x-auto rounded-tarjeta border border-borde shadow-tarjeta bg-tarjeta">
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
                        <tr key={m.id}>
                          <td className="cifra px-4 py-3 whitespace-nowrap">
                            {formatInTimeZone(new Date(m.ocurrido_en), ZONA_AR, "dd/MM")} {hora(new Date(m.ocurrido_en))}
                          </td>
                          <td className="codigo px-4 py-3 font-bold">{m.tubos?.codigo}</td>
                          <td className="px-4 py-3">{TEXTO_MOVIMIENTO[m.tipo]}</td>
                          <td className="px-4 py-3">{m.clientes?.nombre ?? LUGAR_MOVIMIENTO[m.tipo] ?? "—"}</td>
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
                  <p className="text-cuerpo text-tinta-media">Sin paradas todavía.</p>
                ) : (
                  <ol className="flex flex-col gap-1.5">
                    {(paradas ?? []).map((p, i) => (
                      <li key={p.id} className={cn("flex gap-2 text-cuerpo", p.hecha && "text-tinta-suave line-through")}>
                        <span className="cifra font-bold">{i + 1}.</span>
                        {p.clientes?.nombre ?? p.destino}
                      </li>
                    ))}
                  </ol>
                )}
                <LinkText href="/recorrido" className="self-start">
                  Ver el recorrido
                </LinkText>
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
  const { data: paradas } = await supabase.from("paradas").select("id, hecha, cliente_id, destino").eq("fecha", hoy).order("orden");
  const ids = (paradas ?? []).flatMap((p) => (p.cliente_id ? [p.cliente_id] : []));
  const { data: clientes } = ids.length ? await supabase.from("v_cliente_publico").select("id, nombre, direccion").in("id", ids) : { data: [] };
  const porId = new Map((clientes ?? []).map((c) => [c.id, c]));
  const ahora = new Date();
  return (
    <>
      <EncabezadoCelu
        accion={
          <div className="flex shrink-0 items-center gap-2">
            <BotonLetraGrande />
            <Suspense fallback={null}>
              <MenuSesion />
            </Suspense>
          </div>
        }
      />
      <div>
        <p className="text-secundario text-tinta-media">{fechaLarga(ahora)}</p>
        <h1 className="text-h1-compu font-extrabold">
          {saludo(ahora)}, {sesion.nombre.split(" ")[0]}.
        </h1>
      </div>
      <BotonEscanear />
      <section aria-labelledby="entregas-hoy" className="flex flex-col gap-2">
        <h2 id="entregas-hoy" className="text-h2">
          Tus entregas de hoy
        </h2>
        {(paradas ?? []).length === 0 ? (
          <EmptyState titulo="Sin entregas anotadas" bajada="Cuando el dueño arme el recorrido, aparecen acá." />
        ) : (
          <ol className="divide-y divide-divisor overflow-hidden rounded-tarjeta border border-borde shadow-tarjeta bg-tarjeta">
            {(paradas ?? []).map((p, i) => {
              const c = p.cliente_id ? porId.get(p.cliente_id) : null;
              const contenido = (
                <>
                  <span className="cifra flex size-9 shrink-0 items-center justify-center rounded-full bg-tinta text-cuerpo font-bold text-tarjeta">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-cuerpo-l font-bold", p.hecha && "line-through")}>{c?.nombre ?? p.destino}</span>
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
      <ButtonLink href="/clientes?para=pago" variante="outline" tamanio="L" ancho icono={<Banknote aria-hidden />}>
        Cargar un pago
      </ButtonLink>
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
