import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Skeleton } from "@/components/ui/Skeleton";
import { destinoSeguro } from "@/lib/acceso";
import { sesionActual } from "@/lib/supabase/servidor";
import { ClaveCliente } from "./ClaveCliente";

export const metadata: Metadata = { title: "Tu clave" };

async function Contenido({ searchParams }: { searchParams: PageProps<"/clave">["searchParams"] }) {
  const [sesion, params] = await Promise.all([sesionActual(), searchParams]);
  if (!sesion) redirect("/login");
  const volver = destinoSeguro(typeof params.volver === "string" ? params.volver : null);
  const primerNombre = sesion.nombre.trim().split(/\s+/)[0] ?? sesion.nombre;
  return <ClaveCliente usuarioId={sesion.id} nombre={primerNombre} volver={volver} />;
}

function Cargando() {
  return (
    <div className="flex flex-col gap-4" aria-busy>
      <Skeleton className="h-11 w-48" />
      <Skeleton className="h-6 w-64" />
      <Skeleton className="mt-4 h-80 w-full" />
    </div>
  );
}

export default function PaginaClave({ searchParams }: PageProps<"/clave">) {
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}
