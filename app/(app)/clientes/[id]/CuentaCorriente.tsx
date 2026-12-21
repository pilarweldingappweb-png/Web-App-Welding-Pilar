import Link from "next/link";
import { ListaPaginada } from "@/components/ui/Paginador";
import { esquemaCobro, mesPorDefecto, nombreMes } from "@/lib/cobro";
import { hoyAr } from "@/lib/fechas";
import { Banknote, ChevronDown, FileText, MessageCircle, Receipt } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { type Estado } from "@/components/ui/StatusBadge";
import { StatusText } from "@/components/ui/StatusText";
import { Money } from "@/components/ui/Texto";
import { cn } from "@/lib/cn";
import { armarCuenta, type FacturaCuenta, type PagoCuenta } from "@/lib/cuenta";
import { formatearDinero } from "@/lib/dinero";
import { TEXTO_MEDIO } from "@/lib/esquemas-cuenta";
import type { supabaseServidor } from "@/lib/supabase/servidor";
import { linkWhatsApp, textoRecordatorio } from "@/lib/whatsapp";
import { AnularPago } from "./AnularPago";

type Cliente = Awaited<ReturnType<typeof supabaseServidor>>;

const dia = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

/** "Hoy", "Ayer" o la fecha: el título de cada grupo de la actividad. */
function cuandoFue(fecha: string, hoy: string): string {
  if (fecha === hoy) return "Hoy";
  const ayer = new Date(`${hoy}T12:00:00Z`);
  ayer.setUTCDate(ayer.getUTCDate() - 1);
  return fecha === ayer.toISOString().slice(0, 10) ? "Ayer" : dia(fecha);
}

function estadoFactura(f: FacturaCuenta): { texto: string; tono: Estado } {
  if (f.vencida) return { texto: f.estado === "parcial" ? "Vencida · parcial" : "Vencida", tono: "peligro" };
  if (f.estado === "pagada") return { texto: "Pagada", tono: "ok" };
  if (f.estado === "parcial") return { texto: "Parcial", tono: "alerta" };
  return { texto: "Impaga", tono: "neutro" };
}

const ESTADO_PAGO: Record<PagoCuenta["estado"], { texto: string; tono: Estado } | null> = {
  confirmado: null,
  a_confirmar: { texto: "A confirmar", tono: "alerta" },
  rechazado: { texto: "Rechazado", tono: "peligro" },
  anulado: { texto: "Borrado", tono: "neutro" },
};

/** Cuenta corriente del cliente (§9.11): saldo, facturas y pagos con el saldo después de cada uno. Solo dueño. */
export async function CuentaCorriente({ supabase, cliente }: { supabase: Cliente; cliente: { id: string; nombre: string; telefono: string | null } }) {
  const hoy = hoyAr();
  const mes = mesPorDefecto(hoy);
  const [{ data: fs, error: e1 }, { data: ps, error: e2 }, { data: saldo }, { data: cobroCrudo }, { data: notasFacturas }] = await Promise.all([
    supabase.from("v_factura_estado").select("*").eq("cliente_id", cliente.id),
    supabase.from("pagos").select("*").eq("cliente_id", cliente.id),
    supabase.from("v_cliente_saldo").select("*").eq("cliente_id", cliente.id).maybeSingle(),
    // Lo del mes que todavía no tiene factura: no es deuda, pero "Está al día · $0" engañaba (QA 13/12).
    supabase.rpc("cobro_mes", { p_anio: mes.anio, p_mes: mes.mes }),
    supabase.from("facturas").select("id, notas").eq("cliente_id", cliente.id).not("notas", "is", null),
  ]);
  const notaDe = new Map((notasFacturas ?? []).map((f) => [f.id, f.notas]));
  if (e1) throw e1;
  if (e2) throw e2;
  const facturas: FacturaCuenta[] = (fs ?? []).flatMap((f) =>
    f.id && f.numero && f.fecha
      ? [{
          id: f.id,
          numero: f.numero,
          fecha: f.fecha,
          vencimiento: f.vencimiento,
          importe: Number(f.importe),
          saldo: Number(f.saldo),
          estado: (f.estado ?? "impaga") as FacturaCuenta["estado"],
          vencida: Boolean(f.vencida),
          archivoPath: f.archivo_path,
          creadaEn: f.fecha,
          notas: notaDe.get(f.id) ?? null,
        }]
      : [],
  );
  const pagos: PagoCuenta[] = (ps ?? []).map((p) => ({
    id: p.id,
    fecha: p.fecha,
    importe: Number(p.importe),
    medio: p.medio,
    chequeCobro: p.cheque_fecha_cobro,
    estado: p.estado,
    comprobantePath: p.comprobante_path,
    motivo: p.motivo,
    creadoEn: p.created_at,
    notas: p.notas,
  }));

  // Links firmados de 10 minutos para los archivos.
  const urls = new Map<string, string>();
  await Promise.all([
    ...facturas.filter((f) => f.archivoPath).map(async (f) => {
      const { data } = await supabase.storage.from("facturas").createSignedUrl(f.archivoPath!, 600);
      if (data) urls.set(f.id, data.signedUrl);
    }),
    ...pagos.filter((p) => p.comprobantePath).map(async (p) => {
      const { data } = await supabase.storage.from("comprobantes").createSignedUrl(p.comprobantePath!, 600);
      if (data) urls.set(p.id, data.signedUrl);
    }),
  ]);

  const total = Number(saldo?.saldo ?? 0);
  const cobro = esquemaCobro.safeParse(cobroCrudo);
  const delMes = cobro.success ? cobro.data.clientes.find((c) => c.cliente_id === cliente.id && !c.facturado && c.total > 0) : undefined;
  const vencidaMasVieja = facturas.filter((f) => f.vencida).sort((a, b) => (a.vencimiento ?? "").localeCompare(b.vencimiento ?? ""))[0];
  const masViejaConSaldo = vencidaMasVieja ?? facturas.filter((f) => f.saldo > 0).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  const movimientos = armarCuenta(facturas, pagos);

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-1.5">
        <p className="text-cuerpo text-tinta-media">{total > 0 ? "Te debe" : total < 0 ? "Tiene saldo a favor" : "Está al día"}</p>
        {/* Taller claro: el saldo es el número de la pantalla (40 px). */}
        <Money monto={Math.abs(total)} tamanio="hero" className={total > 0 ? "text-peligro-texto" : "text-ok-texto"} />
        {vencidaMasVieja && (
          <p className="text-secundario text-tinta-media">
            La más vieja vencida: N° {vencidaMasVieja.numero}, venció el {dia(vencidaMasVieja.vencimiento!)} ({formatearDinero(vencidaMasVieja.saldo)} pendientes)
          </p>
        )}
        {/* Como link dentro de la tarjeta de la deuda y no como un tercer botón grande: menos carga en el celu. */}
        {total > 0 && cliente.telefono && masViejaConSaldo && (
          <a
            href={linkWhatsApp(
              cliente.telefono,
              textoRecordatorio({
                cliente: cliente.nombre,
                factura: `N° ${masViejaConSaldo.numero}`,
                fecha: dia(masViejaConSaldo.fecha),
                importe: formatearDinero(masViejaConSaldo.saldo),
                vencimiento: masViejaConSaldo.vencimiento ? dia(masViejaConSaldo.vencimiento) : dia(masViejaConSaldo.fecha),
              }),
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 w-fit items-center gap-2 text-cuerpo font-bold text-tinta underline decoration-2 underline-offset-4 hover:decoration-[3px] [&_svg]:size-5 [&_svg]:shrink-0"
          >
            <MessageCircle aria-hidden />
            Recordarle por WhatsApp
          </a>
        )}
        {delMes && (
          <div className="mt-1 flex flex-col gap-0.5 border-t border-divisor pt-3">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-cuerpo">
              <span>Pendiente de facturar</span>
              <Money monto={delMes.total} className="text-cuerpo-l" />
            </p>
            <p className="text-secundario text-tinta-suave">{nombreMes(mes)}: se suma a la deuda cuando cargues la factura.</p>
          </div>
        )}
      </Card>
      {/* Si no entran en un renglón cada uno, van uno abajo del otro (nunca el texto partido). */}
      <div className="flex flex-wrap gap-3">
        <ButtonLink href={`/clientes/${cliente.id}/factura`} variante="outline" tamanio="L" className="flex-[1_1_10rem]">
          Cargar factura
        </ButtonLink>
        <ButtonLink href={`/clientes/${cliente.id}/pago`} tamanio="L" className="flex-[1_1_10rem]">
          Cargar pago
        </ButtonLink>
      </div>
      <Link href={`/facturas/pdf?volver=${encodeURIComponent(`/clientes/${cliente.id}?ver=cuenta`)}`} className="-mt-2 inline-flex min-h-12 items-center self-start text-cuerpo font-bold underline underline-offset-4">
        ¿Tenés los PDF de ARCA? Subí varias facturas juntas
      </Link>

      {movimientos.length === 0 ? (
        <EmptyState icono={<Receipt />} titulo="Todavía no hay facturas ni pagos" />
      ) : (
        <section aria-labelledby="actividad" className="flex flex-col gap-2">
          <h2 id="actividad" className="text-h2">
            Actividad
          </h2>
          {/* Benchmarking UX 2.4 (Mercado Pago): por fecha, una fila por movimiento; tocándola, el detalle. */}
          {/* Taller claro: la fecha como título chico sobre el fondo y cada movimiento en su tarjeta. */}
          {/* De a 10 por página (19/12, sin scroll infinito); cada página arranca con su fecha. */}
          <ListaPaginada como="ul" id="lista-actividad" nombre="movimientos" etiqueta="Facturas y pagos" className="flex flex-col gap-2.5">
            {movimientos.map((m, i) => {
              const grupo = cuandoFue(m.fecha, hoy);
              const titulo = i % 10 === 0 || cuandoFue(movimientos[i - 1]!.fecha, hoy) !== grupo ? grupo : null;
              const esFactura = m.tipo === "factura";
              const chip = esFactura ? estadoFactura(m.factura) : ESTADO_PAGO[m.pago.estado];
              const archivo = urls.get(esFactura ? m.factura.id : m.pago.id);
              return (
                <li key={esFactura ? `f-${m.factura.id}` : `p-${m.pago.id}`} className="flex flex-col">
                  {titulo && <p className="pt-1.5 pb-1 text-secundario font-bold text-tinta-suave">{titulo}</p>}
                  <details className="group @container rounded-tarjeta border border-divisor bg-tarjeta">
                    <summary className="flex min-h-18 cursor-pointer list-none items-center gap-3 rounded-tarjeta px-4 py-3 hover:bg-hover active:bg-hover [&::-webkit-details-marker]:hidden">
                      <span
                        aria-hidden
                        className={cn(
                          "flex size-10 shrink-0 items-center justify-center rounded-full [&_svg]:size-5",
                          !esFactura ? "bg-ok-bg text-ok-texto" : chip?.tono === "peligro" ? "bg-peligro-bg text-peligro" : "bg-hover text-tinta-media",
                        )}
                      >
                        {esFactura ? <FileText /> : <Banknote />}
                      </span>
                      {/* Angosto: el monto va debajo del texto, así no lo aprieta letra por letra (QA 18/12, F-01). */}
                      <span className="flex min-w-0 flex-1 flex-col gap-1 @[30rem]:flex-row @[30rem]:items-center @[30rem]:gap-3">
                        <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-cuerpo font-bold [overflow-wrap:anywhere]">{esFactura ? "Factura" : TEXTO_MEDIO[m.pago.medio]}</span>
                        {" "}
                        <span className="text-secundario text-tinta-suave [overflow-wrap:anywhere]">{esFactura ? `N° ${m.factura.numero}` : "Pago"}</span>
                        {chip && (
                          <StatusText tono={chip.tono} className="text-secundario">
                            {chip.texto}
                            {esFactura && m.factura.estado === "parcial" ? ` · debe ${formatearDinero(m.factura.saldo)}` : ""}
                          </StatusText>
                        )}
                      </span>
                      <span className={cn("cifra shrink-0 text-monto @[30rem]:text-right", !esFactura && "text-ok-texto", !esFactura && m.pago.estado === "anulado" && "line-through")}>
                        {esFactura ? formatearDinero(m.factura.importe) : `−${formatearDinero(m.pago.importe)}`}
                      </span>
                      </span>
                      <ChevronDown aria-hidden className="size-5 shrink-0 text-tinta-suave transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                    </summary>
                    <div className="flex flex-col gap-1 px-4 pb-3 pl-17 text-secundario text-tinta-media">
                      <span>
                        {esFactura
                          ? [`Del ${dia(m.factura.fecha)}`, m.factura.vencimiento && `vence ${dia(m.factura.vencimiento)}`, m.factura.estado === "parcial" && `debe ${formatearDinero(m.factura.saldo)}`].filter(Boolean).join(" · ")
                          : [`Del ${dia(m.pago.fecha)}`, m.pago.medio === "cheque" && m.pago.chequeCobro && `cheque, se cobra el ${dia(m.pago.chequeCobro)}`, m.pago.motivo].filter(Boolean).join(" · ")}
                      </span>
                      {(esFactura ? m.factura.notas : m.pago.notas) && <span className="text-tinta">Nota: {esFactura ? m.factura.notas : m.pago.notas}</span>}
                      <span>Saldo: {formatearDinero(m.saldoDespues)}</span>
                      <span className="flex flex-wrap gap-4">
                        {archivo && (
                          <a href={archivo} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center font-bold text-tinta underline">
                            {esFactura ? "Ver factura" : "Ver comprobante"}
                          </a>
                        )}
                        {!esFactura && m.pago.estado === "confirmado" && <AnularPago pagoId={m.pago.id} importe={m.pago.importe} />}
                      </span>
                    </div>
                  </details>
                </li>
              );
            })}
          </ListaPaginada>
        </section>
      )}
    </div>
  );
}
