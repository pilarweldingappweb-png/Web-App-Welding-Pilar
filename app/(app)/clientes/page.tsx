import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { FileSpreadsheet, Store } from "lucide-react";
import { LinkText } from "@/components/ui/LinkText";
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
      {/* "Cargar varios" se usa poco: va al lado del título y no ocupa un renglón más antes de la lista. */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 compu:contents">
        <h1 className="text-display compu:sr-only">Clientes</h1>
        {conCostado && (
          <LinkText href="/clientes/importar" className="compu:hidden" icono={<FileSpreadsheet aria-hidden />}>
            Cargar varios
          </LinkText>
        )}
      </div>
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
      <Suspense
        fallback={
          <>
            <h1 className="text-display compu:sr-only">Clientes</h1>
            <SkeletonLista filas={6} />
          </>
        }
      >
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}
