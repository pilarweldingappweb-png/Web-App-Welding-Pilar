import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/ui/LinkText";
import { Skeleton } from "@/components/ui/Skeleton";
import { hoyAr } from "@/lib/fechas";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { CargarCompartida, type ClienteFactura } from "./CargarCompartida";

export const metadata: Metadata = { title: "Cargar factura" };

/**
 * Factura compartida desde otra app (share_target, solo Android con la app instalada).
 * Los archivos esperan en el celu (`lib/compartidos.ts`); acá se elige el cliente y se cargan de a uno.
 * Solo el dueño (proxy: ruta `/facturas`).
 */
async function Contenido({ searchParams }: PageProps<"/facturas/compartida">) {
  const sp = await searchParams;
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("v_cliente_publico").select("id, nombre, direccion").order("nombre");
  const clientes: ClienteFactura[] = (data ?? []).flatMap((c) => (c.id && c.nombre ? [{ id: c.id, nombre: c.nombre, direccion: c.direccion }] : []));
  return <CargarCompartida clientes={clientes} hoy={hoyAr()} sinArchivo={sp.sin_archivo === "1"} />;
}

export default function PaginaFacturaCompartida(props: PageProps<"/facturas/compartida">) {
  return (
    <>
      <BackLink href="/cobros" texto="Volver" />
      <h1 className="text-display compu:text-h1-compu">Cargar factura</h1>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Contenido {...props} />
      </Suspense>
    </>
  );
}
