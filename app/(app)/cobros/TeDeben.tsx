import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListaPaginada } from "@/components/ui/Paginador";
import { Money } from "@/components/ui/Texto";
import { cn } from "@/lib/cn";
import { esquemaCobro, mesPorDefecto } from "@/lib/cobro";
import { formatearDinero } from "@/lib/dinero";
import { hoyAr } from "@/lib/fechas";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { linkWhatsApp, textoRecordatorio } from "@/lib/whatsapp";
import { TablaDeudores } from "./TablaDeudores";
import { nombreParaMostrar } from "@/lib/nombre-cliente";
import { ButtonLink } from "@/components/ui/Button";

const dia = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

/** Deudores (§9.18, prueba 6.12): quién debe, cuánto, desde cuándo y días de atraso; el más atrasado arriba. */
export async function TeDeben() {
  const supabase = await supabaseServidor();
  const mes = mesPorDefecto(hoyAr());
  const [{ data: saldos, error }, { data: pendientes }, { data: clientes }, { data: cobroCrudo }] = await Promise.all([
    supabase.from("v_cliente_saldo").select("*").gt("saldo", 0),
    supabase.from("v_factura_estado").select("cliente_id, numero, fecha, vencimiento, saldo").gt("saldo", 0).order("fecha"),
    supabase.from("clientes").select("id, telefono_e164"),
    supabase.rpc("cobro_mes", { p_anio: mes.anio, p_mes: mes.mes }),
  ]);
  // Lo que todavía no se facturó del mes: "Nadie te debe" engañaba si había para facturar (QA 14/12).
  const cobro = esquemaCobro.safeParse(cobroCrudo);
  const aFacturar = cobro.success ? cobro.data.clientes.filter((c) => !c.facturado).reduce((a, c) => a + c.total, 0) : 0;
  if (error) throw error;
  const telefonos = new Map((clientes ?? []).map((c) => [c.id, c.telefono_e164]));
  const filas = (saldos ?? [])
    .flatMap((s) => {
      if (!s.cliente_id || !s.nombre) return [];
      const vieja = (pendientes ?? []).find((f) => f.cliente_id === s.cliente_id);
      return [{ id: s.cliente_id, nombre: nombreParaMostrar(s.nombre), saldo: Number(s.saldo), atraso: s.dias_atraso ?? 0, vieja, telefono: telefonos.get(s.cliente_id) ?? null }];
    })
    .sort((a, b) => b.atraso - a.atraso || b.saldo - a.saldo);
  const total = filas.reduce((a, f) => a + f.saldo, 0);
  const recordatorio = (f: (typeof filas)[number]) =>
    f.telefono && f.vieja?.numero && f.vieja.fecha
      ? linkWhatsApp(
          f.telefono,
          textoRecordatorio({
            cliente: f.nombre,
            facturas: (pendientes ?? []).flatMap((p) =>
              p.cliente_id === f.id && p.numero && p.fecha ? [{ numero: p.numero, fecha: p.fecha, saldo: Number(p.saldo), vencimiento: p.vencimiento }] : [],
            ),
            hoy: hoyAr(),
          }),
        )
      : null;

  return (
    <>
      {filas.length > 0 && <p className="text-cuerpo text-tinta-media">{`${filas.length} ${filas.length === 1 ? "cliente" : "clientes"} · ${formatearDinero(total)}`}</p>}
      {filas.length === 0 ? (
        aFacturar > 0 ? (
          <div className="flex flex-col gap-2 rounded-tarjeta border border-divisor bg-tarjeta p-4">
            <p className="text-cuerpo-l font-bold">Nadie te debe: no hay facturas impagas.</p>
            <p className="text-cuerpo">Para facturar este mes: {formatearDinero(aFacturar)}</p>
            <Link href="/cobros" className="inline-flex min-h-12 items-center self-start text-cuerpo font-bold underline underline-offset-4">
              Ver lo que hay para facturar
            </Link>
          </div>
        ) : (
          <EmptyState titulo="No hay facturas impagas" bajada="Todas las facturas están pagadas." accion={<ButtonLink href="/cobros" variante="outline" tamanio="M">Ver lo que hay para facturar</ButtonLink>} />
        )
      ) : (
        <>
        <TablaDeudores
          filas={filas.map((f) => ({ id: f.id, nombre: f.nombre, saldo: f.saldo, atraso: f.atraso, desde: f.vieja?.fecha ?? null, factura: f.vieja?.numero ?? null, whatsapp: recordatorio(f) }))}
        />
        <ListaPaginada como="ul" id="lista-deben" nombre="clientes" etiqueta="Clientes que deben" className="flex flex-col gap-3 compu:hidden">
          {filas.map((f) => (
            <li key={f.id} className="flex flex-col gap-2 rounded-tarjeta border border-divisor bg-tarjeta p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <Link href={`/clientes/${f.id}?ver=cuenta`} className="inline-flex min-h-12 items-center text-cuerpo-l font-bold underline-offset-4 hover:underline">
                  {f.nombre}
                </Link>
                <Money monto={f.saldo} className="text-h2 text-peligro-texto" />
              </div>
              <p className={cn("text-secundario", f.atraso > 0 ? "font-bold text-peligro-texto" : "text-tinta-media")}>
                {f.vieja ? `Debe desde el ${dia(f.vieja.fecha)} (factura N° ${f.vieja.numero})` : "Debe"}
                {f.atraso > 0 ? ` · ${f.atraso} ${f.atraso === 1 ? "día" : "días"} de atraso` : " · sin vencer"}
              </p>
              {recordatorio(f) && (
                <a
                  href={recordatorio(f)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-12 items-center gap-2 self-start text-cuerpo font-bold underline"
                >
                  <MessageCircle aria-hidden className="size-5" />
                  Recordarle por WhatsApp
                </a>
              )}
            </li>
          ))}
        </ListaPaginada>
        </>
      )}
    </>
  );
}
