import { Cabecera } from "@/components/layout/Cabecera";
import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Store } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonLista } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";
import { leerClientes } from "./datos";
import { agruparPorLetra, esFiltroCliente } from "./lista";
import { AbrirPrimero } from "./AbrirPrimero";
import { ListaClientes } from "./ListaClientes";

export const metadata: Metadata = { title: "Clientes" };

async function Contenido({ searchParams }: { searchParams: PageProps<"/clientes">["searchParams"] }) {
  const sp = await searchParams;
  const paraPago = sp.para === "pago";
  const filtroInicial = esFiltroCliente(sp.filtro) ? sp.filtro : "todos";
  const datos = await leerClientes();
  if (!datos) redirect("/login");
  // En la compu la lista va al costado (layout, dueño y empleado): acá va la invitación a elegir.
  const conCostado = !paraPago;
  const primero = filtroInicial === "todos" ? agruparPorLetra(datos.filas)[0]?.filas[0] : undefined;
  return (
    <>
      {/* "Cargar varios" se usa poco: va al lado del título y no ocupa un renglón más antes de la lista. */}
      <Cabecera
        titulo="Clientes"
        compuOculto
      />
      <div className={cn(conCostado && "compu:hidden")}>
        <ListaClientes clientes={datos.filas} esDuenio={datos.esDuenio} paraPago={paraPago} filtroInicial={filtroInicial} />
      </div>
      {conCostado && (
        <div className="hidden compu:block">
          {primero && <AbrirPrimero href={`/clientes/${primero.id}`} />}
          <EmptyState icono={<Store />} titulo="Elegí un cliente de la lista" bajada={datos.esDuenio ? "Vas a ver sus tubos y su cuenta corriente." : "Vas a ver sus tubos y podés cargarle un pago."} />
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
            <Cabecera titulo="Clientes" compuOculto />
            <SkeletonLista filas={6} />
          </>
        }
      >
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}
