import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Store } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonLista } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";
import { leerClientes } from "./datos";
import { esFiltroCliente } from "./lista";
import { ListaClientes } from "./ListaClientes";

export const metadata: Metadata = { title: "Clientes" };

async function Contenido({ searchParams }: { searchParams: PageProps<"/clientes">["searchParams"] }) {
  const sp = await searchParams;
  const paraPago = sp.para === "pago";
  const filtroInicial = esFiltroCliente(sp.filtro) ? sp.filtro : "todos";
  const datos = await leerClientes();
  if (!datos) redirect("/login");
  // En la compu el dueño tiene la lista al costado (layout): acá va la invitación a elegir.
  const conCostado = datos.esDuenio && !paraPago;
  return (
    <>
      <div className={cn(conCostado && "compu:hidden")}>
        <ListaClientes clientes={datos.filas} esDuenio={datos.esDuenio} paraPago={paraPago} filtroInicial={filtroInicial} />
      </div>
      {conCostado && (
        <div className="hidden compu:block">
          <EmptyState icono={<Store />} titulo="Elegí un cliente de la lista" bajada="Vas a ver sus tubos y su cuenta corriente." />
        </div>
      )}
    </>
  );
}

export default function PaginaClientes({ searchParams }: PageProps<"/clientes">) {
  return (
    <>
      <h1 className="text-display compu:sr-only">Clientes</h1>
      <Suspense fallback={<SkeletonLista filas={6} />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}
