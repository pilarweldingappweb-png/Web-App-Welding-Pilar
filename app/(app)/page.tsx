import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import { Banknote, ChevronRight, ChevronsRight, Clock, PackageOpen, Route, ScanLine, TriangleAlert, Truck } from "lucide-react";
import { DosColumnas } from "@/components/layout/AppShell";
import { EncabezadoCelu } from "@/components/layout/EncabezadoCelu";
import { BotonLetraGrande } from "@/components/layout/LetraGrande";
import { MenuSesion } from "@/components/layout/MenuSesion";
import { AlertRow } from "@/components/ui/AlertRow";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton, SkeletonLista } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { leerAvisos, textoAviso, TONO_AVISO } from "@/lib/avisos";
import { cn } from "@/lib/cn";
import { esquemaCobro, mesPorDefecto, nombreMes } from "@/lib/cobro";
import { formatearDinero } from "@/lib/dinero";
import { fechaLarga, hora, hoyAr, ZONA_AR } from "@/lib/fechas";
import { TEXTO_MOVIMIENTO } from "@/lib/hoja-de-vida";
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
      className="flex items-center gap-4 rounded-tarjeta bg-accion px-4 py-1.5 text-blanco transition-transform hover:bg-accion-hover active:translate-y-0.5"
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-boton-m bg-accion-sombra">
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
        <span aria-hidden className="shrink-0 [&_svg]:size-6">
          {icono}
        </span>
        {/* Un solo renglón: un nombre largo termina en "…" y el Inicio sigue entrando sin scroll (Tarea 4). */}
        <span className="min-w-0 flex-1 truncate text-cuerpo font-bold">{titulo}</span>
        <ChevronRight aria-hidden className="size-5 shrink-0 text-tinta-suave" />
      </Link>
    </li>
  );
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

async function InicioDuenio({ sesion }: { sesion: Sesion }) {
  const supabase = await supabaseServidor();
  const hoy = hoyAr();
  const mesCobro = mesPorDefecto(hoy);
  const [{ data: tubos }, { data: paradas }, { data: pedidos }, { data: avisos }, { data: saldos }, { data: movs }, { data: cobroCrudo }] = await Promise.all([
    supabase.from("tubos").select("estado, ph_vence").neq("estado", "baja"),
    supabase.from("paradas").select("id, hecha, orden, cliente_id, destino, clientes(nombre)").eq("fecha", formatInTimeZone(new Date(), ZONA_AR, "yyyy-MM-dd")).order("orden"),
    supabase.from("pedidos").select("id, cliente_id, cantidad, clientes(nombre)").eq("tipo", "retiro").eq("hecho", false),
    supabase.from("v_avisos").select("*"),
    supabase.from("v_cliente_saldo").select("saldo").gt("saldo", 0),
    supabase.from("movimientos").select("id, tipo, ocurrido_en, tubos(codigo), clientes(nombre)").order("ocurrido_en", { ascending: false }).limit(8),
    supabase.rpc("cobro_mes", { p_anio: mesCobro.anio, p_mes: mesCobro.mes }),
  ]);
  const cuenta = (e: string) => (tubos ?? []).filter((t) => t.estado === e).length;
  // Un lleno con la prueba vencida no se puede entregar: no cuenta como lleno sino como "Recarga y prueba",
  // así los cuatro recuadros más el camión suman el total.
  const llenoVencido = (t: { estado: string; ph_vence: string | null }) => t.estado === "galpon_lleno" && t.ph_vence !== null && t.ph_vence < hoy;
  const llenos = (tubos ?? []).filter((t) => t.estado === "galpon_lleno" && !llenoVencido(t)).length;
  const recargaYPrueba = cuenta("recarga") + cuenta("prueba") + (tubos ?? []).filter(llenoVencido).length;
  const enCamion = cuenta("camion");
  // Lo que falta facturar del mes (Cobros › Alquiler del mes): clientes con importe y sin factura cargada.
  const cobro = esquemaCobro.safeParse(cobroCrudo);
  const aFacturar = cobro.success ? cobro.data.clientes.filter((c) => !c.facturado).reduce((a, c) => a + c.total, 0) : 0;
  const pendientes = (paradas ?? []).filter((p) => !p.hecha);
  const lista = leerAvisos(avisos ?? []);
  const phPorVencer = lista.filter((a) => a.tipo === "ph_por_vencer" || a.tipo === "ph_vencida").length;
  const parados = lista.filter((a) => a.tipo === "parado").length;
  const teDeben = (saldos ?? []).reduce((a, s) => a + Number(s.saldo), 0);
  const ahora = new Date();

  // Primero los retiros pedidos (prueba 8.9), después pruebas y tubos parados.
  const medio: ReactNode[] = [
    ...(pedidos ?? []).map((p) => (
      <FilaHoy key={p.id} href={`/clientes/${p.cliente_id}`} icono={<PackageOpen />} titulo={`Retirar ${plural(p.cantidad, "tubo", "tubos")} en ${p.clientes?.nombre ?? "un cliente"}`} />
    )),
    ...(phPorVencer > 0 ? [<FilaHoy key="ph" href="/avisos?ver=prueba" icono={<TriangleAlert />} tono="alerta" titulo={`${plural(phPorVencer, "prueba", "pruebas")} por hacer`} />] : []),
    ...(parados > 0 ? [<FilaHoy key="parados" href="/avisos?ver=parado" icono={<Clock />} tono="alerta" titulo={plural(parados, "tubo parado", "tubos parados")} />] : []),
  ];

  const paraHoy = (
    <section aria-labelledby="para-hoy" className="flex flex-col gap-1.5">
      {/* En el celu la fecha va en este renglón (Tarea 4): un renglón menos y el Inicio entra sin scroll. */}
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="para-hoy" className="text-h2">
          Para hoy
        </h2>
        <p className="min-w-0 truncate text-secundario text-tinta-media compu:hidden">{fechaLarga(ahora)}</p>
      </div>
      <ul className="divide-y divide-divisor overflow-hidden rounded-tarjeta border-[1.5px] border-borde bg-tarjeta">
        <FilaHoy href="/recorrido" icono={<Route />} titulo={pendientes.length ? `${plural(pendientes.length, "parada", "paradas")} en el recorrido` : "Armar el recorrido de hoy"} />
        {/* Como mucho 4 filas, para que el Inicio entre sin scroll con la barra del navegador (Tarea 4): el recorrido,
            lo que te deben y en el medio dos; si hay más, la segunda pasa a "N cosas más para revisar" (lleva a Avisos). */}
        {medio.length > 2 ? (
          <>
            {medio[0]}
            <FilaHoy href="/avisos" icono={<ChevronsRight />} titulo={`${medio.length - 1} cosas más para revisar`} />
          </>
        ) : (
          medio
        )}
        {teDeben > 0 ? (
          <FilaHoy href="/cobros?ver=deben" icono={<Banknote />} tono="peligro" titulo={`Te deben ${formatearDinero(teDeben)}`} />
        ) : aFacturar > 0 ? (
          // Sin deudas cargadas pero con alquiler o acarreo sin facturar: "Nadie te debe" engañaba.
          <FilaHoy href="/cobros" icono={<Banknote />} titulo={`${formatearDinero(aFacturar)} a facturar de ${nombreMes(mesCobro).split(" ")[0]!.toLowerCase()}`} />
        ) : (
          <FilaHoy href="/cobros?ver=deben" icono={<Banknote />} titulo="Nadie te debe" />
        )}
      </ul>
    </section>
  );

  const total = (tubos ?? []).length;
  // Tiles más bajos en el celu (Tarea 4): misma letra, menos aire.
  const bajo = "gap-0 px-2.5 py-1";
  const tiles = (compu: boolean) => (
    <div className={cn("grid gap-2.5", compu ? "grid-cols-5" : "grid-cols-4")}>
      <StatTile href="/tubos?filtro=cliente" oscuro cifra={cuenta("cliente")} etiqueta={compu ? "En clientes" : "Clientes"} orden={compu ? "arriba" : "abajo"} className={compu ? undefined : bajo} />
      <StatTile href="/tubos?filtro=galpon_lleno" cifra={llenos} etiqueta="Llenos" orden={compu ? "arriba" : "abajo"} className={compu ? undefined : bajo} />
      <StatTile href="/tubos?filtro=galpon_vacio" cifra={cuenta("galpon_vacio")} etiqueta="Vacíos" orden={compu ? "arriba" : "abajo"} className={compu ? undefined : bajo} />
      <StatTile href="/tubos?filtro=fuera" cifra={recargaYPrueba} etiqueta={compu ? "En recarga o prueba" : "Recarga y prueba"} orden={compu ? "arriba" : "abajo"} className={compu ? undefined : bajo} />
      {compu && <StatTile href="/cobros?ver=deben" cifra={formatearDinero(teDeben)} etiqueta="Te deben" orden="arriba" />}
    </div>
  );

  return (
    <>
      {/* Celu */}
      <div data-inicio-celu className="flex flex-col gap-1.5 compu:hidden">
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
          {/* Letras un poco más juntas: "Buenas noches, Rubén." entra en un renglón a 390 px y el Inicio no hace scroll. */}
          <h1 className="text-display tracking-[-0.035em]">
            {saludo(ahora)}, {sesion.nombre.split(" ")[0]}.
          </h1>
        </div>
        <BotonEscanear />
        {paraHoy}
        <section data-inicio-ultimo aria-labelledby="tus-tubos" className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <h2 id="tus-tubos" className="text-h2">
              Tus tubos: {total}
            </h2>
            <Link href="/camion" className="-my-2 inline-flex min-h-11 items-center gap-1.5 text-cuerpo font-bold underline underline-offset-4">
              <Truck aria-hidden className="size-5" />
              {enCamion > 0 ? `Mi camión: ${enCamion}` : "Mi camión"}
            </Link>
          </div>
          {tiles(false)}
        </section>
      </div>

      {/* Compu */}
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
                {lista.length === 0 ? (
                  <AlertRow tono="ok" titulo="Todo en orden" />
                ) : (
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-3">
                    {lista.slice(0, 6).map((a, i) => {
                      const t = textoAviso(a, formatearDinero);
                      return <AlertRow key={i} tono={TONO_AVISO[a.tipo]} titulo={t.titulo} bajada={t.bajada} href="/avisos" />;
                    })}
                  </div>
                )}
              </section>
              <section aria-labelledby="ultimos" className="flex flex-col gap-3">
                <h2 id="ultimos" className="text-h2">
                  Últimos movimientos
                </h2>
                <div className="overflow-x-auto rounded-tarjeta border-[1.5px] border-borde bg-tarjeta">
                  <table className="w-full text-left text-cuerpo">
                    <thead className="text-secundario text-tinta-media">
                      <tr>
                        <th className="px-4 py-3 font-bold">Hora</th>
                        <th className="px-4 py-3 font-bold">Tubo</th>
                        <th className="px-4 py-3 font-bold">Qué pasó</th>
                        <th className="px-4 py-3 font-bold">Cliente</th>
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
                          <td className="px-4 py-3">{m.clientes?.nombre ?? "—"}</td>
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
              {paraHoy}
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
                <Link href="/recorrido" className="inline-flex min-h-11 items-center text-cuerpo font-bold underline underline-offset-4">
                  Ver el recorrido
                </Link>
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
          <ol className="divide-y divide-divisor overflow-hidden rounded-tarjeta border-[1.5px] border-borde bg-tarjeta">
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
                <li key={p.id} className={cn(p.hecha && "opacity-70")}>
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
