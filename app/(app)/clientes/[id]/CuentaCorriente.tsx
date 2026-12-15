import { esquemaCobro, mesPorDefecto, nombreMes } from "@/lib/cobro";
import { hoyAr } from "@/lib/fechas";
import { FileText, MessageCircle, Plus, Receipt } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge, type Estado } from "@/components/ui/StatusBadge";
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
  const mes = mesPorDefecto(hoyAr());
  const [{ data: fs, error: e1 }, { data: ps, error: e2 }, { data: saldo }, { data: cobroCrudo }] = await Promise.all([
    supabase.from("v_factura_estado").select("*").eq("cliente_id", cliente.id),
    supabase.from("pagos").select("*").eq("cliente_id", cliente.id),
    supabase.from("v_cliente_saldo").select("*").eq("cliente_id", cliente.id).maybeSingle(),
    // Lo del mes que todavía no tiene factura: no es deuda, pero "Está al día · $0" engañaba (QA 13/12).
    supabase.rpc("cobro_mes", { p_anio: mes.anio, p_mes: mes.mes }),
  ]);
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
        <Money monto={Math.abs(total)} className={cn("text-display", total > 0 ? "text-peligro-texto" : "text-ok-texto")} />
        {vencidaMasVieja && (
          <p className="text-cuerpo font-bold text-peligro-texto">
            La más vieja vencida: N° {vencidaMasVieja.numero}, venció el {dia(vencidaMasVieja.vencimiento!)} ({formatearDinero(vencidaMasVieja.saldo)} pendientes).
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
          <p className="border-t-[1.5px] border-divisor pt-2 text-cuerpo">
            <span className="font-bold">Pendiente de facturar: {formatearDinero(delMes.total)}</span>
            <span className="text-tinta-media"> ({nombreMes(mes).toLowerCase()}). Se suma a la deuda cuando cargues la factura.</span>
          </p>
        )}
      </Card>
      {/* Si no entran en un renglón cada uno, van uno abajo del otro (nunca el texto partido). */}
      <div className="flex flex-wrap gap-3">
        <ButtonLink href={`/clientes/${cliente.id}/factura`} variante="outline" tamanio="M" className="flex-[1_1_13rem]" icono={<FileText aria-hidden />}>
          Cargar factura
        </ButtonLink>
        <ButtonLink href={`/clientes/${cliente.id}/pago`} tamanio="M" className="flex-[1_1_13rem]" icono={<Plus aria-hidden />}>
          Cargar pago
        </ButtonLink>
      </div>

      {movimientos.length === 0 ? (
        <EmptyState icono={<Receipt />} titulo="Todavía no hay facturas ni pagos" />
      ) : (
        <ol className="flex flex-col divide-y divide-divisor rounded-tarjeta border-[1.5px] border-borde bg-tarjeta" aria-label="Facturas y pagos">
          {movimientos.map((m) =>
            m.tipo === "factura" ? (
              <li key={`f-${m.factura.id}`} className="flex flex-col gap-1 p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-cuerpo-l font-bold">Factura N° {m.factura.numero}</span>
                  <Money monto={m.factura.importe} className="text-cuerpo-l font-bold" />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-secundario text-tinta-media">
                  <span>{dia(m.factura.fecha)}</span>
                  {m.factura.vencimiento && <span>· vence {dia(m.factura.vencimiento)}</span>}
                  <StatusBadge estado={estadoFactura(m.factura).tono}>{estadoFactura(m.factura).texto}</StatusBadge>
                  {m.factura.estado === "parcial" && <span>debe {formatearDinero(m.factura.saldo)}</span>}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-secundario">
                  {urls.get(m.factura.id) ? (
                    <a href={urls.get(m.factura.id)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center font-bold underline">
                      Ver factura
                    </a>
                  ) : (
                    <span />
                  )}
                  <span className="text-tinta-media">Saldo: {formatearDinero(m.saldoDespues)}</span>
                </div>
              </li>
            ) : (
              <li key={`p-${m.pago.id}`} className="flex flex-col gap-1 p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-cuerpo-l font-bold">Pago · {TEXTO_MEDIO[m.pago.medio]}</span>
                  <Money monto={-m.pago.importe} className={cn("text-cuerpo-l font-bold", m.pago.estado === "anulado" && "line-through")} />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-secundario text-tinta-media">
                  <span>{dia(m.pago.fecha)}</span>
                  {m.pago.medio === "cheque" && m.pago.chequeCobro && <span>· cheque, se cobra el {dia(m.pago.chequeCobro)}</span>}
                  {ESTADO_PAGO[m.pago.estado] && <StatusBadge estado={ESTADO_PAGO[m.pago.estado]!.tono}>{ESTADO_PAGO[m.pago.estado]!.texto}</StatusBadge>}
                  {m.pago.motivo && <span>· {m.pago.motivo}</span>}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-secundario">
                  <span className="flex flex-wrap gap-4">
                    {urls.get(m.pago.id) && (
                      <a href={urls.get(m.pago.id)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center font-bold underline">
                        Ver comprobante
                      </a>
                    )}
                    {m.pago.estado === "confirmado" && <AnularPago pagoId={m.pago.id} importe={m.pago.importe} />}
                  </span>
                  <span className="text-tinta-media">Saldo: {formatearDinero(m.saldoDespues)}</span>
                </div>
              </li>
            ),
          )}
        </ol>
      )}
    </div>
  );
}
