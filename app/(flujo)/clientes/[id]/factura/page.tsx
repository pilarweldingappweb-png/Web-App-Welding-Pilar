import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/ui/LinkText";
import { Skeleton } from "@/components/ui/Skeleton";
import { leerMes, textoMes } from "@/lib/cobro";
import { hoyAr } from "@/lib/fechas";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { FormFactura } from "./FormFactura";

export const metadata: Metadata = { title: "Cargar factura" };

async function Contenido({ params, searchParams }: PageProps<"/clientes/[id]/factura">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await supabaseServidor();
  const [{ data: c }, { data: cfg }] = await Promise.all([
    supabase.from("clientes").select("id, nombre, cuit").eq("id", id).maybeSingle(),
    supabase.from("negocio_config").select("dias_vencimiento_factura").eq("id", 1).maybeSingle(),
  ]);
  if (!c) notFound();
  const periodo = leerMes(typeof sp.periodo === "string" ? sp.periodo : null);
  const importe = typeof sp.importe === "string" && /^\d+(\.\d+)?$/.test(sp.importe) ? Number(sp.importe) : null;
  return (
    <>
      <BackLink href={periodo ? `/cobros?mes=${textoMes(periodo)}` : `/clientes/${id}?ver=cuenta`} texto="Volver" />
      <h1 className="text-display compu:text-h1-compu">Cargar factura</h1>
      <p className="text-cuerpo-l">{c.nombre}</p>
      <FormFactura clienteId={id} hoy={hoyAr()} periodo={periodo ? textoMes(periodo) : ""} importe={importe} diasVence={cfg?.dias_vencimiento_factura} cuitCliente={c.cuit} />
    </>
  );
}

export default function PaginaFactura(props: PageProps<"/clientes/[id]/factura">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Contenido {...props} />
    </Suspense>
  );
}
