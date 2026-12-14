import type { Metadata } from "next";
import { Suspense } from "react";
import { destinoSeguro } from "@/lib/acceso";
import { BackLink } from "@/components/ui/LinkText";
import { Skeleton } from "@/components/ui/Skeleton";
import { FormCliente } from "../../../clientes/nuevo/FormCliente";

export const metadata: Metadata = { title: "Cliente nuevo" };

/**
 * Cliente rápido desde la entrega (QA 14/12): solo nombre y teléfono, para el dueño y el empleado.
 * La pantalla completa de clientes (/clientes/nuevo) sigue siendo del dueño.
 */
async function Contenido({ searchParams }: { searchParams: PageProps<"/visita/cliente/nuevo">["searchParams"] }) {
  const sp = await searchParams;
  const pedido = typeof sp.volver === "string" ? destinoSeguro(sp.volver) : "/";
  // Solo vuelve a la elección del cliente de la entrega; cualquier otra cosa, a escanear.
  const volver = pedido.startsWith("/visita/cliente") ? pedido : "/escanear";
  return (
    <>
      <BackLink href={volver} texto="Volver" />
      <h1 className="text-display compu:text-h1-compu">Cliente nuevo</h1>
      <FormCliente volver={volver} rapido />
    </>
  );
}

export default function PaginaClienteRapido({ searchParams }: PageProps<"/visita/cliente/nuevo">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}
