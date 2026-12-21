import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/ui/LinkText";
import { Skeleton } from "@/components/ui/Skeleton";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { SubirFacturas, type ClienteConCuit } from "./SubirFacturas";

export const metadata: Metadata = { title: "Subir facturas en PDF" };

/**
 * Subir facturas en PDF (Rubén, 21/12): uno o varios PDF de ARCA; la app lee número, fecha e importe y encuentra
 * el cliente por el CUIT. Se revisa la lista y se guardan todas juntas. Solo el dueño (proxy: ruta `/facturas`).
 */
async function Contenido({ searchParams }: PageProps<"/facturas/pdf">) {
  const sp = await searchParams;
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("clientes").select("id, nombre, cuit").eq("activo", true).order("nombre");
  const clientes: ClienteConCuit[] = (data ?? []).map((c) => ({ id: c.id, nombre: c.nombre, cuit: c.cuit }));
  const volver = typeof sp.volver === "string" && sp.volver.startsWith("/") && !sp.volver.startsWith("//") ? sp.volver : "/cobros";
  return <SubirFacturas clientes={clientes} volver={volver} compartidos={sp.compartidos === "1"} />;
}

export default function PaginaSubirFacturas(props: PageProps<"/facturas/pdf">) {
  return (
    <>
      <BackLink href="/cobros" texto="Volver" />
      <h1 className="text-display compu:text-h1-compu">Subir facturas en PDF</h1>
      <p className="text-cuerpo text-tinta-media">
        Elegí los PDF que generaste en ARCA, uno o varios juntos. La app lee el número, la fecha y el importe, y encuentra el cliente por el CUIT. Revisás y guardás.
      </p>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Contenido {...props} />
      </Suspense>
    </>
  );
}
