import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { Banknote, ChevronRight, CircleAlert, MapPinOff, MessageCircle, Navigation, Pencil, Phone } from "lucide-react";
import { AlertRow } from "@/components/ui/AlertRow";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { BackLink } from "@/components/ui/LinkText";
import { ClientAvatar } from "@/components/ui/ClientAvatar";
import { Money } from "@/components/ui/Texto";
import { StatusText } from "@/components/ui/StatusText";
import { ListGroup, ListRow } from "@/components/ui/ListRow";
import { Skeleton, SkeletonLista } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";
import { formatearDinero } from "@/lib/dinero";
import { fechaAr, fechaCorta, hora, hoyAr } from "@/lib/fechas";
import { diasEntreFechas } from "@/lib/hoja-de-vida";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import { telefonoParaMostrar } from "@/lib/telefono";
import { linkWhatsApp, textoRecordatorio, textoSaludoCliente } from "@/lib/whatsapp";
import Link from "next/link";
import { CargandoLink } from "@/components/ui/CargandoLink";
import { SumarAlRecorrido } from "../../avisos/SumarAlRecorrido";
import { CondicionesAlquiler } from "./CondicionesAlquiler";
import { CuentaCorriente } from "./CuentaCorriente";
import { FiltroTubos } from "./FiltroTubos";
import { nombreParaMostrar } from "@/lib/nombre-cliente";

export const metadata: Metadata = { title: "Cliente" };

function Acciones({
  telefono,
  lat,
  lng,
  direccion,
  texto,
}: {
  telefono: string | null;
  lat: number | null;
  lng: number | null;
  direccion: string | null;
  /** Mensaje con el que se abre el chat (saludo y tubos). */
  texto: string;
}) {
  const destino =
    lat != null && lng != null
      ? `${lat},${lng}`
      : direccion
        ? encodeURIComponent(direccion)
        : null;
  // Taller claro: tres recuadros claros con el ícono arriba (QA 15/12: "WhatsApp" se salía del recuadro).
  const clase =
    "flex min-h-19 flex-1 flex-col items-center justify-center gap-1.5 rounded-boton-l border border-divisor bg-tarjeta px-1 py-2 text-center text-cuerpo leading-tight font-bold hover:bg-hover [&_svg]:size-6";
  const icono = "flex items-center justify-center text-tinta";
  return (
    // Se acomodan solas: con "Editar" son cuatro y a 320 px no entraban en una fila (QA 14/12).
    <div className="grid grid-cols-[repeat(auto-fit,minmax(4.75rem,1fr))] gap-2.5">
      {telefono && (
        <a
          href={linkWhatsApp(telefono, texto)}
          target="_blank"
          rel="noopener noreferrer"
          className={clase}
        >
          <span className={cn(icono, "text-ok")}>
            <MessageCircle aria-hidden />
          </span>
          WhatsApp
        </a>
      )}
      {telefono && (
        <a href={`tel:${telefono}`} className={clase}>
          <span className={icono}>
            <Phone aria-hidden />
          </span>
          Llamar
        </a>
      )}
      {destino && (
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${destino}`}
          target="_blank"
          rel="noopener noreferrer"
          className={clase}
        >
          <span className={icono}>
            <Navigation aria-hidden />
          </span>
          Cómo llegar
        </a>
      )}
    </div>
  );
}

async function Contenido({
  params,
  searchParams,
}: PageProps<"/clientes/[id]">) {
  const [{ id }, sp, sesion] = await Promise.all([
    params,
    searchParams,
    sesionActual(),
  ]);
  const verCuenta = sp.ver === "cuenta";
  if (!sesion) redirect("/login");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await supabaseServidor();
  const hoy = hoyAr();

  // Empleado: versión simple con lo que muestra la vista pública (§9.11).
  if (sesion.rol !== "duenio") {
    const [{ data: c }, { data: tubosCliente }] = await Promise.all([
      supabase.from("v_cliente_publico").select("*").eq("id", id).maybeSingle(),
      // Gas y capacidad, como en la ficha del dueño; sin días ni alquiler, que son del dueño (21/12).
      supabase.from("v_tubo_publico").select("id, codigo, gas, capacidad, propietario_id").eq("cliente_id", id).eq("estado", "cliente").order("codigo"),
    ]);
    if (!c?.nombre) notFound();
    const tubosEmp = tubosCliente ?? [];
    return (
      <>
        {/* En la compu la lista está al costado (como el dueño). */}
        <BackLink href="/clientes" texto="Clientes" className="compu:hidden" />
        <Encabezado nombre={nombreParaMostrar(c.nombre)} detalle={c.direccion} />
        <Acciones
          telefono={c.telefono_e164}
          lat={c.lat}
          lng={c.lng}
          direccion={c.direccion}
          texto={textoSaludoCliente({ cliente: c.nombre, negocio: null, tubos: [] })}
        />
        <ButtonLink
          href={`/clientes/${id}/pago`}
          tamanio="L"
          ancho
          icono={<Banknote aria-hidden />}
        >
          Cargar un pago
        </ButtonLink>
        <h2 className="text-h2">
          Tiene {tubosEmp.length === 1 ? "1 tubo" : `${tubosEmp.length} tubos`}
        </h2>
        {tubosEmp.length === 0 ? (
          <EmptyState titulo="No tiene tubos tuyos ahora" bajada="Para dejarle uno, escaneá el tubo y elegí Entregar." accion={<ButtonLink href="/escanear" variante="outline" tamanio="M">Escanear un tubo</ButtonLink>} />
        ) : (
          <ListGroup>
            {tubosEmp.map((t) => (
              <ListRow
                key={t.id}
                href={t.id ? `/tubos/${t.id}/accion?desde=${encodeURIComponent(`/clientes/${id}`)}` : undefined}
                titulo={<span className="codigo">{t.codigo}</span>}
                bajada={`${t.gas ?? ""}${t.capacidad ? ` · ${t.capacidad}` : ""}${t.propietario_id ? (t.propietario_id === id ? " · Es suyo" : " · Es de otro cliente") : ""}`}
              />
            ))}
          </ListGroup>
        )}
      </>
    );
  }

  const [{ data: c }, { data: tubos }, { data: cfg }, { data: tarifa }, { data: pedidos }] =
    await Promise.all([
      supabase.from("clientes").select("*").eq("id", id).maybeSingle(),
      supabase
        .from("tubos")
        .select(
          "id, codigo, capacidad, desde, tipos_gas(nombre), estadias(desde, hasta), tubos_de_clientes(cliente_id, clientes(nombre))",
        )
        .eq("cliente_id", id)
        .eq("estado", "cliente")
        .order("codigo"),
      supabase
        .from("negocio_config")
        .select("nombre, periodo_alquiler_dias, umbral_parado_dias")
        .maybeSingle(),
      supabase
        .from("tarifas")
        .select("precio")
        .eq("concepto", "alquiler_mes")
        .is("gas_id", null)
        .lte("vigente_desde", hoy)
        .order("vigente_desde", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("pedidos")
        .select("id, tipo, cantidad, nota, fecha, created_at, paradas(id, fecha, hecha)")
        .eq("cliente_id", id)
        .eq("hecho", false)
        .order("created_at"),
    ]);
  if (!c) notFound();
  const [{ data: saldo }, { data: cargosMes }, { data: impagas }] = await Promise.all([
    supabase.from("v_cliente_saldo").select("saldo").eq("cliente_id", id).maybeSingle(),
    supabase.rpc("cargos_alquiler", { p_anio: Number(hoy.slice(0, 4)), p_mes: Number(hoy.slice(5, 7)) }),
    supabase.from("v_factura_estado").select("numero, fecha, vencimiento, saldo").eq("cliente_id", id).gt("saldo", 0),
  ]);
  const facturasImpagas = (impagas ?? []).flatMap((f) => (f.numero && f.fecha ? [{ numero: f.numero, fecha: f.fecha, saldo: Number(f.saldo), vencimiento: f.vencimiento }] : []));
  const mesesEsteMes = (cargosMes ?? []).filter((x) => x.cliente_id === id).length;
  const saldoCliente = Number(saldo?.saldo ?? 0);
  const periodo = cfg?.periodo_alquiler_dias ?? 30;
  const umbral = cfg?.umbral_parado_dias ?? 60;
  const precio =
    c.alquiler_mes_propio ??
    (tarifa?.precio != null ? Number(tarifa.precio) : null);
  const filas = (tubos ?? []).map((t) => {
    const desde =
      t.estadias.find((e) => e.hasta === null)?.desde ?? fechaAr(t.desde);
    const dias = Math.max(0, diasEntreFechas(desde, hoy));
    return {
      id: t.id,
      codigo: t.codigo,
      gas: t.tipos_gas?.nombre ?? "",
      capacidad: t.capacidad,
      desde,
      dias,
      enPeriodo: dias % periodo,
      // Tubos de clientes (23/12): no pagan alquiler ni cuentan como parados.
      ajeno: t.tubos_de_clientes ? (t.tubos_de_clientes.cliente_id === id ? "Es suyo" : `Es de ${nombreParaMostrar(t.tubos_de_clientes.clientes?.nombre ?? "otro cliente")}`) : null,
    };
  });
  const nuestros = filas.filter((f) => f.ajeno === null);
  const ajenos = filas.filter((f) => f.ajeno !== null);

  return (
    <>
      {/* En la compu la lista está al costado: sin "‹ Clientes" (rediseño 18/12). */}
      <div className="flex min-h-12 items-center justify-between gap-3">
        <BackLink href="/clientes" texto="Clientes" className="compu:hidden" />
        <ButtonLink href={`/clientes/${id}/editar`} variante="outline" tamanio="S" icono={<Pencil aria-hidden />} className="ml-auto">
          Editar
        </ButtonLink>
      </div>
      <Encabezado
        nombre={nombreParaMostrar(c.nombre)}
        detalle={[c.direccion, c.localidad].filter(Boolean).join(", ") || null}
        extra={[mismoNombre(c.razon_social, c.nombre) ? null : c.razon_social, c.cuit ? `CUIT ${c.cuit}` : null, c.condicion_iva, c.email].filter(Boolean).join(" · ") || null}
      />
      {/* Benchmarking UX 2.2 (Jobber): el saldo y el alquiler en una tarjeta; tocándola, la cuenta corriente.
          En la pestaña de la cuenta no va: ahí el saldo está en grande (07-cuenta). */}
      {!verCuenta && (
      <Link
        href={`/clientes/${c.id}?ver=cuenta`}
        replace
        aria-label={`${saldoCliente > 0 ? `Te debe ${formatearDinero(saldoCliente)}` : saldoCliente < 0 ? `Saldo a favor ${formatearDinero(-saldoCliente)}` : "Al día"}. Ver la cuenta corriente`}
        className="flex items-center gap-3 rounded-tarjeta border border-divisor bg-tarjeta px-4 py-3.5 hover:bg-hover"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          {saldoCliente > 0 ? (
            <StatusText tono="peligro" icono={<CircleAlert aria-hidden strokeWidth={2.4} />} className="text-cuerpo-l">
              Te debe
            </StatusText>
          ) : saldoCliente < 0 ? (
            <StatusText tono="info" className="text-cuerpo-l">Saldo a favor</StatusText>
          ) : (
            <StatusText tono="ok" className="text-cuerpo-l">Al día</StatusText>
          )}
          {saldoCliente !== 0 && <Money monto={Math.abs(saldoCliente)} tamanio="fila" className={saldoCliente > 0 ? "text-peligro-texto" : "text-info-texto"} />}
        </span>
        <span className="text-secundario text-tinta-suave">
          {c.paga_alquiler ? `Paga alquiler${mesesEsteMes ? ` · ${mesesEsteMes === 1 ? "1 mes" : `${mesesEsteMes} meses`} este mes` : ""}` : "No paga alquiler"}
        </span>
        </span>
        {/* La flecha dice que se toca; "ver la cuenta corriente" repetía la pestaña de abajo (auditoría UX 20/12). */}
        <ChevronRight aria-hidden className="size-6 shrink-0 text-tinta-media" />
      </Link>
      )}
      <Acciones
        telefono={c.telefono_e164}
        lat={c.lat}
        lng={c.lng}
        direccion={c.direccion}
        // Rubén (21/12): si debe, el WhatsApp de la ficha ya lleva el recordatorio con las facturas y el total.
        texto={
          saldoCliente > 0 && facturasImpagas.length
            ? textoRecordatorio({ cliente: c.nombre, facturas: facturasImpagas, hoy })
            : textoSaludoCliente({ cliente: c.nombre, negocio: cfg?.nombre ?? null, tubos: nuestros.map((f) => f.codigo) })
        }
      />
      {c.telefono_e164 && (
        <p className="text-secundario text-tinta-media">
          Teléfono {telefonoParaMostrar(c.telefono_e164)}
        </p>
      )}
      {(!c.telefono_e164 || c.lat === null) && (
        <AlertRow
          tono="alerta"
          icono={c.telefono_e164 ? <MapPinOff /> : <Phone />}
          titulo={!c.telefono_e164 && c.lat === null ? "Le falta el teléfono y la ubicación" : !c.telefono_e164 ? "Le falta el teléfono" : "Le falta la ubicación"}
          bajada={
            !c.telefono_e164 && c.lat === null
              ? "Cargalos para mandarle el remito por WhatsApp y verlo en el mapa."
              : !c.telefono_e164
                ? "Cargalo para mandarle el remito y los avisos por WhatsApp."
                : "Cargala para verlo en el mapa y en el recorrido."
          }
          accion={
            // Botón a la vista: la tarjeta entera tocable no se notaba (auditoría UX 20/12).
            <ButtonLink href={`/clientes/${id}/editar`} variante="outline" tamanio="S" icono={<Pencil aria-hidden />}>
              Completar datos
            </ButtonLink>
          }
        />
      )}

      {(pedidos ?? []).map((p) => {
        const enRecorrido = p.paradas.some((x) => x.fecha === hoy && !x.hecha);
        const cuando = new Date(p.created_at);
        return (
          <div key={p.id} className="relative flex flex-col gap-1 overflow-hidden rounded-tarjeta border border-divisor bg-tarjeta py-3.5 pr-4 pl-5">
            <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-alerta" />
            <p className="text-cuerpo font-bold text-alerta-texto">
              Pidió {p.tipo === "retiro" ? "retirar" : "llevar"} {p.cantidad === 1 ? "1 tubo" : `${p.cantidad} tubos`}{" "}
              {p.fecha === hoy ? "hoy" : `el ${fechaCorta(cuando)}`}, {hora(cuando)}
            </p>
            {p.nota && <p className="text-secundario text-tinta-media">{p.nota}</p>}
            {enRecorrido ? (
              <p className="text-secundario font-bold">Ya está en el recorrido de hoy.</p>
            ) : (
              <SumarAlRecorrido clienteId={c.id} pedidoId={p.id} texto="Sumar al recorrido de hoy" />
            )}
          </div>
        );
      })}

      <nav
        aria-label="Secciones del cliente"
        className="grid grid-cols-2 gap-1 rounded-boton-m bg-hover p-1"
      >
        {(
          [
            [`Tubos · ${filas.length}`, `/clientes/${c.id}`, !verCuenta],
            ["Cuenta corriente", `/clientes/${c.id}?ver=cuenta`, verCuenta],
          ] as const
        ).map(([texto, href, activo]) => (
          <Link
            key={texto}
            href={href}
            replace
            aria-current={activo ? "page" : undefined}
            className={cn(
              "flex min-h-12 items-center justify-center gap-2 rounded-boton-s px-3 text-boton-s font-bold",
              activo ? "border border-divisor bg-tarjeta text-tinta" : "font-normal text-tinta-media",
            )}
          >
            {texto}
            <CargandoLink />
          </Link>
        ))}
      </nav>

      {verCuenta ? (
        <CuentaCorriente
          supabase={supabase}
          cliente={{ id: c.id, nombre: c.nombre, telefono: c.telefono_e164 }}
        />
      ) : (
        <section
          className="flex flex-col gap-3"
          aria-labelledby="tubos-cliente"
        >
          <h2 id="tubos-cliente" className="text-h2">
            Tiene {filas.length === 1 ? "1 tubo" : `${filas.length} tubos`}
          </h2>
          <CondicionesAlquiler
            cliente={{
              id: c.id,
              paga: c.paga_alquiler,
              propio: c.alquiler_mes_propio,
            }}
            texto={
              c.paga_alquiler
                ? `Paga alquiler · ${precio != null ? formatearDinero(precio) : "precio sin cargar"} cada ${periodo} días cumplidos`
                : "No paga alquiler · solo acarreo"
            }
          />
          {filas.length === 0 ? (
            <EmptyState titulo="No tiene tubos tuyos ahora" bajada="Para dejarle uno, escaneá el tubo y elegí Entregar." accion={<ButtonLink href="/escanear" variante="outline" tamanio="M">Escanear un tubo</ButtonLink>} />
          ) : nuestros.length === 0 ? null : c.paga_alquiler ? (
            <FiltroTubos
              tubos={nuestros.map((f) => ({
                id: f.id,
                codigo: f.codigo,
                detalle: `${f.gas}${f.capacidad ? ` · ${f.capacidad}` : ""}`,
                desde: f.desde,
                porCumplirse: periodo - f.enPeriodo <= 7,
              }))}
              periodo={periodo}
              hoy={hoy}
              clienteId={c.id}
            />
          ) : (
            <ListGroup>
              {nuestros.map((f) => (
                <ListRow
                  key={f.id}
                  href={`/tubos/${f.id}?desde=${encodeURIComponent(`/clientes/${c.id}`)}`}
                  titulo={<span className="codigo">{f.codigo}</span>}
                  bajada={`${f.gas}${f.capacidad ? ` · ${f.capacidad}` : ""}`}
                  extra={
                    <span
                      className={cn(
                        "text-cuerpo font-bold",
                        f.dias >= umbral
                          ? "text-peligro-texto"
                          : "text-tinta-media",
                      )}
                    >
                      {f.dias === 0
                        ? "Desde hoy"
                        : `Hace ${f.dias} ${f.dias === 1 ? "día" : "días"}`}
                    </span>
                  }
                />
              ))}
            </ListGroup>
          )}
          {ajenos.length > 0 && (
            <>
              <h3 className="text-cuerpo-l font-bold">Tubos de clientes · no pagan alquiler</h3>
              <ListGroup>
                {ajenos.map((f) => (
                  <ListRow
                    key={f.id}
                    href={`/tubos/${f.id}?desde=${encodeURIComponent(`/clientes/${c.id}`)}`}
                    titulo={<span className="codigo">{f.codigo}</span>}
                    bajada={`${f.gas}${f.capacidad ? ` · ${f.capacidad}` : ""} · ${f.ajeno}`}
                  />
                ))}
              </ListGroup>
            </>
          )}
        </section>
      )}
    </>
  );
}

/** La razón social no se repite abajo del nombre si dice lo mismo (pasa con casi todos los clientes cargados del listado). */
function mismoNombre(razon: string | null, nombre: string): boolean {
  const limpio = (t: string) => t.normalize("NFD").replace(/[^a-z0-9]/gi, "").toLowerCase();
  return !razon || limpio(razon) === limpio(nombre);
}

function Encabezado({ nombre, detalle, extra = null }: { nombre: string; detalle: string | null; extra?: string | null }) {
  return (
    // Taller claro: avatar azul marino con las iniciales y el nombre en 26 px sobre el fondo, sin tarjeta.
    <div className="flex items-center gap-4">
      <ClientAvatar nombre={nombre} className="compu:size-16" />
      <div className="min-w-0">
        <h1 className="text-display-cliente break-words hyphens-auto compu:text-h1-compu">{nombre}</h1>
        {detalle && <p className="text-cuerpo text-tinta-media">{detalle}</p>}
        {extra && <p className="text-secundario text-tinta-suave">{extra}</p>}
      </div>
    </div>
  );
}

export default function PaginaCliente({
  params,
  searchParams,
}: PageProps<"/clientes/[id]">) {
  return (
    <>
      <Suspense
        fallback={
          <Card className="flex flex-col gap-3" aria-busy>
            <BackLink href="/clientes" texto="Clientes" />
            <Skeleton className="h-16 w-64" />
            <SkeletonLista filas={4} />
          </Card>
        }
      >
        <Contenido params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}
