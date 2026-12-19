import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { ConCostado } from "@/components/layout/ConCostado";
import { Card } from "@/components/ui/Card";
import { BackLink } from "@/components/ui/LinkText";
import { Money } from "@/components/ui/Texto";
import { fechaCorta } from "@/lib/fechas";
import { Skeleton } from "@/components/ui/Skeleton";
import { hoyAr } from "@/lib/fechas";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import { FormPago, type FacturaPendiente } from "./FormPago";

export const metadata: Metadata = { title: "Cargar pago" };

async function Contenido({ params }: { params: PageProps<"/clientes/[id]/pago">["params"] }) {
  const [{ id }, sesion] = await Promise.all([params, sesionActual()]);
  if (!sesion) redirect("/login");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await supabaseServidor();
  const esDuenio = sesion.rol === "duenio";
  const { data: c } = await supabase.from("v_cliente_publico").select("id, nombre").eq("id", id).maybeSingle();
  if (!c?.nombre) notFound();

  let facturas: FacturaPendiente[] = [];
  let deuda: number | null = null;
  let duenio: string | null = null;
  if (esDuenio) {
    const [{ data: fs }, { data: saldo }] = await Promise.all([
      supabase.from("v_factura_estado").select("id, numero, fecha, saldo").eq("cliente_id", id).gt("saldo", 0).order("fecha"),
      supabase.from("v_cliente_saldo").select("saldo").eq("cliente_id", id).maybeSingle(),
    ]);
    facturas = (fs ?? []).flatMap((f) => (f.id && f.numero && f.fecha ? [{ id: f.id, numero: f.numero, fecha: f.fecha, saldo: Number(f.saldo) }] : []));
    deuda = Number(saldo?.saldo ?? 0);
  } else {
    const { data } = await supabase.rpc("nombre_duenio");
    duenio = data ? String(data).split(" ")[0]! : "el dueño";
  }
  const costado = esDuenio ? (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="text-cuerpo text-tinta-media">{deuda !== null && deuda < 0 ? "Tiene a favor" : "Debe"}</p>
        <Money monto={Math.abs(deuda ?? 0)} className="text-h1-compu" />
      </div>
      {facturas.length > 0 ? (
        <section aria-labelledby="sin-pagar" className="flex flex-col gap-2">
          <h2 id="sin-pagar" className="text-cuerpo font-bold">
            {facturas.length === 1 ? "1 factura sin pagar" : `${facturas.length} facturas sin pagar`}
          </h2>
          <ul className="flex flex-col divide-y divide-divisor">
            {facturas.slice(0, 8).map((f) => (
              <li key={f.id} className="flex items-baseline justify-between gap-3 py-2.5 text-cuerpo">
                <span>
                  N° {f.numero} <span className="text-tinta-media">· {fechaCorta(new Date(`${f.fecha}T12:00:00-03:00`))}</span>
                </span>
                <Money monto={f.saldo} className="font-bold" />
              </li>
            ))}
          </ul>
          {facturas.length > 8 && <p className="text-secundario text-tinta-media">Y {facturas.length - 8} más.</p>}
          <p className="text-secundario text-tinta-media">El pago se descuenta primero de la más vieja, salvo que elijas otra.</p>
        </section>
      ) : (
        <p className="text-cuerpo text-tinta-media">No tiene facturas sin pagar.</p>
      )}
    </Card>
  ) : (
    <Card className="flex flex-col gap-2">
      <h2 className="text-cuerpo font-bold">Lo confirma {duenio ?? "el dueño"}</h2>
      <p className="text-cuerpo text-tinta-media">Cargás el importe, cómo pagó y la foto del comprobante. Se descuenta de lo que debe cuando lo confirma.</p>
    </Card>
  );
  return (
    <>
      <BackLink href={`/clientes/${id}${esDuenio ? "?ver=cuenta" : ""}`} texto="Volver" />
      <ConCostado costado={costado}>
        <h1 className="text-display compu:text-h1-compu">Cargar pago</h1>
        <p className="text-cuerpo-l">{c.nombre}</p>
        <FormPago clienteId={id} hoy={hoyAr()} esDuenio={esDuenio} facturas={facturas} deuda={deuda} duenio={duenio} />
      </ConCostado>
    </>
  );
}

export default function PaginaPago({ params }: PageProps<"/clientes/[id]/pago">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Contenido params={params} />
    </Suspense>
  );
}
