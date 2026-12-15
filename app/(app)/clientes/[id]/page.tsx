import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { Banknote, MapPin, MessageCircle, Pencil, Phone } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { BackLink } from "@/components/ui/LinkText";
import { ListGroup, ListRow } from "@/components/ui/ListRow";
import { Skeleton, SkeletonLista } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";
import { formatearDinero } from "@/lib/dinero";
import { fechaAr, fechaCorta, hora, hoyAr } from "@/lib/fechas";
import { diasEntreFechas } from "@/lib/hoja-de-vida";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import { telefonoParaMostrar } from "@/lib/telefono";
import { linkWhatsApp, textoSaludoCliente } from "@/lib/whatsapp";
import Link from "next/link";
import { CargandoLink } from "@/components/ui/CargandoLink";
import { SumarAlRecorrido } from "../../avisos/SumarAlRecorrido";
import { CondicionesAlquiler } from "./CondicionesAlquiler";
import { CuentaCorriente } from "./CuentaCorriente";
import { FiltroTubos } from "./FiltroTubos";

export const metadata: Metadata = { title: "Cliente" };

function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter((p) => /^[\p{L}\d]/u.test(p))
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

function Acciones({
  telefono,
  lat,
  lng,
  direccion,
  texto,
  editar,
}: {
  editar?: string;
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
  const clase =
    "flex min-h-21 flex-1 flex-col items-center justify-center gap-1.5 rounded-boton-m border border-borde bg-tarjeta px-1 py-2 text-center text-secundario leading-tight font-semibold shadow-tarjeta hover:bg-hover [&_svg]:size-5";
  // Ícono en un círculo celeste arriba del texto (QA 15/12: "WhatsApp" se salía del recuadro).
  const icono = "flex size-10 items-center justify-center rounded-full bg-info-bg text-marca";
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
          <span className={icono}>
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
            <MapPin aria-hidden />
          </span>
          Cómo llegar
        </a>
      )}
      {editar && (
        <Link href={editar} className={clase}>
          <span className={icono}>
            <Pencil aria-hidden />
          </span>
          Editar
        </Link>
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
    const { data: c } = await supabase
      .from("v_cliente_publico")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!c?.nombre) notFound();
    return (
      <>
        <Encabezado nombre={c.nombre} detalle={c.direccion} />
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
          Tiene{" "}
          {c.tubos?.length === 1 ? "1 tubo" : `${c.tubos?.length ?? 0} tubos`}
        </h2>
        {c.tubos && c.tubos.length > 0 && (
          <ListGroup>
            {c.tubos.map((codigo) => (
              <ListRow
                key={codigo}
                titulo={<span className="codigo">{codigo}</span>}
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
          "id, codigo, capacidad, desde, tipos_gas(nombre), estadias(desde, hasta)",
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
  const [{ data: saldo }, { data: cargosMes }] = await Promise.all([
    supabase.from("v_cliente_saldo").select("saldo").eq("cliente_id", id).maybeSingle(),
    supabase.rpc("cargos_alquiler", { p_anio: Number(hoy.slice(0, 4)), p_mes: Number(hoy.slice(5, 7)) }),
  ]);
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
    };
  });

  return (
    <>
      <Encabezado
        nombre={c.nombre}
        detalle={[c.direccion, c.localidad].filter(Boolean).join(", ") || null}
        extra={[mismoNombre(c.razon_social, c.nombre) ? null : c.razon_social, c.cuit ? `CUIT ${c.cuit}` : null, c.condicion_iva, c.email].filter(Boolean).join(" · ") || null}
      />
      {/* Benchmarking UX 2.2 (Jobber): una línea con el alquiler y el saldo; tocándola, la cuenta corriente. */}
      <Link
        href={`/clientes/${c.id}?ver=cuenta`}
        replace
        className="flex min-h-12 items-center justify-between gap-3 rounded-tarjeta border border-borde shadow-tarjeta bg-tarjeta px-4 py-2 hover:bg-hover"
      >
        <span className="min-w-0 text-cuerpo">
          {c.paga_alquiler ? `Paga alquiler${mesesEsteMes ? ` · ${mesesEsteMes === 1 ? "1 mes" : `${mesesEsteMes} meses`} este mes` : ""}` : "No paga alquiler"}
        </span>
        <span className={cn("cifra shrink-0 text-cuerpo-l font-extrabold", saldoCliente > 0 ? "text-peligro-texto" : saldoCliente < 0 ? "text-info" : "text-ok-texto")}>
          {saldoCliente > 0 ? `Te debe ${formatearDinero(saldoCliente)}` : saldoCliente < 0 ? `Saldo a favor ${formatearDinero(-saldoCliente)}` : "Al día"}
        </span>
      </Link>
      <Acciones
        editar={`/clientes/${id}/editar`}
        telefono={c.telefono_e164}
        lat={c.lat}
        lng={c.lng}
        direccion={c.direccion}
        texto={textoSaludoCliente({ cliente: c.nombre, negocio: cfg?.nombre ?? null, tubos: filas.map((f) => f.codigo) })}
      />
      {c.telefono_e164 && (
        <p className="text-secundario text-tinta-media">
          Teléfono {telefonoParaMostrar(c.telefono_e164)}
        </p>
      )}

      {(pedidos ?? []).map((p) => {
        const enRecorrido = p.paradas.some((x) => x.fecha === hoy && !x.hecha);
        const cuando = new Date(p.created_at);
        return (
          <div key={p.id} className="flex flex-col gap-1 rounded-tarjeta bg-alerta-bg px-4 py-3.5 text-alerta-texto">
            <p className="text-cuerpo font-bold">
              Pidió {p.tipo === "retiro" ? "retirar" : "llevar"} {p.cantidad === 1 ? "1 tubo" : `${p.cantidad} tubos`}{" "}
              {p.fecha === hoy ? "hoy" : `el ${fechaCorta(cuando)}`}, {hora(cuando)}
            </p>
            {p.nota && <p className="text-secundario">{p.nota}</p>}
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
            ["Tubos", `/clientes/${c.id}`, !verCuenta],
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
              activo ? "bg-tarjeta text-tinta shadow-sm" : "text-tinta-media",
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
            <EmptyState titulo="No tiene tubos tuyos ahora" />
          ) : c.paga_alquiler ? (
            <FiltroTubos
              tubos={filas.map((f) => ({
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
              {filas.map((f) => (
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
    // Rediseño 15/12: tarjeta azul marino, como la ficha del tubo.
    <div className="superficie-oscura flex items-center gap-4 rounded-tarjeta bg-marca-oscuro p-4.5 text-blanco shadow-elevada">
      <span
        aria-hidden
        className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accion text-cuerpo-l font-bold text-blanco compu:size-16 compu:text-h2"
      >
        {iniciales(nombre)}
      </span>
      {/* ~30 px y sin el botón al lado: el nombre entra en un renglón (QA 14/12). "Editar" va con las acciones. */}
      <div className="min-w-0">
        <h1 className="text-[1.875rem] leading-tight font-extrabold tracking-[-0.02em] break-words">{nombre}</h1>
        {detalle && <p className="text-cuerpo text-sobre-oscuro-suave">{detalle}</p>}
        {extra && <p className="text-secundario text-sobre-oscuro-suave">{extra}</p>}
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
      <BackLink href="/clientes" texto="Clientes" />
      <Suspense
        fallback={
          <Card className="flex flex-col gap-3" aria-busy>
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
