import type { Metadata } from "next";
import { Suspense } from "react";
import { destinoSeguro } from "@/lib/acceso";
import { BackLink } from "@/components/ui/LinkText";
import { Skeleton } from "@/components/ui/Skeleton";
import { FormCliente } from "./FormCliente";

export const metadata: Metadata = { title: "Cliente nuevo" };

async function Contenido({ searchParams }: { searchParams: PageProps<"/clientes/nuevo">["searchParams"] }) {
  const sp = await searchParams;
  const volver = typeof sp.volver === "string" ? destinoSeguro(sp.volver) : null;
  // Desde la entrega ("¿Dónde lo dejás?"): cliente rápido, solo nombre y teléfono (Tarea 5).
  const rapido = Boolean(volver?.startsWith("/visita/cliente"));
  // "Volver" arriba del título, como en las demás pantallas.
  return (
    <>
      <BackLink href={volver && volver !== "/" ? volver : "/clientes"} texto="Volver" />
      <h1 className="text-display compu:text-h1-compu">Cliente nuevo</h1>
      <FormCliente volver={volver && volver !== "/" ? volver : null} rapido={rapido} />
    </>
  );
}

export default function PaginaClienteNuevo({ searchParams }: PageProps<"/clientes/nuevo">) {
  return (
    <>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}
