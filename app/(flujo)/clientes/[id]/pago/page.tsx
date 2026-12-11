import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { BackLink } from "@/components/ui/LinkText";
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
  return (
    <>
      <BackLink href={`/clientes/${id}${esDuenio ? "?ver=cuenta" : ""}`} texto={c.nombre} />
      <h1 className="text-display compu:text-h1-compu">Cargar pago</h1>
      <p className="text-cuerpo-l">{c.nombre}</p>
      <FormPago clienteId={id} hoy={hoyAr()} esDuenio={esDuenio} facturas={facturas} deuda={deuda} duenio={duenio} />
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
