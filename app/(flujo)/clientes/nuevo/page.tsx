import type { Metadata } from "next";
import { Suspense } from "react";
import { destinoSeguro } from "@/lib/acceso";
import { Skeleton } from "@/components/ui/Skeleton";
import { FormCliente } from "./FormCliente";

export const metadata: Metadata = { title: "Cliente nuevo" };

async function Contenido({ searchParams }: { searchParams: PageProps<"/clientes/nuevo">["searchParams"] }) {
  const sp = await searchParams;
  const volver = typeof sp.volver === "string" ? destinoSeguro(sp.volver) : null;
  return <FormCliente volver={volver && volver !== "/" ? volver : null} />;
}

export default function PaginaClienteNuevo({ searchParams }: PageProps<"/clientes/nuevo">) {
  return (
    <>
      <h1 className="text-display compu:text-h1-compu">Cliente nuevo</h1>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}
