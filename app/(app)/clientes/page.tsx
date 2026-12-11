import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SkeletonLista } from "@/components/ui/Skeleton";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import { ListaClientes, type FilaCliente } from "./ListaClientes";

export const metadata: Metadata = { title: "Clientes" };

async function Contenido({ searchParams }: { searchParams: PageProps<"/clientes">["searchParams"] }) {
  const paraPago = (await searchParams).para === "pago";
  const sesion = await sesionActual();
  if (!sesion) redirect("/login");
  const supabase = await supabaseServidor();
  const esDuenio = sesion.rol === "duenio";
  let filas: FilaCliente[];
  if (esDuenio) {
    const [{ data: clientes, error }, { data: tubos }] = await Promise.all([
      supabase.from("clientes").select("id, nombre, direccion, paga_alquiler, telefono_e164").eq("activo", true).order("nombre"),
      supabase.from("tubos").select("cliente_id").eq("estado", "cliente"),
    ]);
    if (error) throw error;
    const cuenta = new Map<string, number>();
    for (const t of tubos ?? []) if (t.cliente_id) cuenta.set(t.cliente_id, (cuenta.get(t.cliente_id) ?? 0) + 1);
    filas = (clientes ?? []).map((c) => ({ id: c.id, nombre: c.nombre, direccion: c.direccion, tubos: cuenta.get(c.id) ?? 0, pagaAlquiler: c.paga_alquiler }));
  } else {
    const { data, error } = await supabase.from("v_cliente_publico").select("id, nombre, direccion, tubos").order("nombre");
    if (error) throw error;
    filas = (data ?? []).flatMap((c) => (c.id && c.nombre ? [{ id: c.id, nombre: c.nombre, direccion: c.direccion, tubos: c.tubos?.length ?? 0, pagaAlquiler: null }] : []));
  }
  return <ListaClientes clientes={filas} esDuenio={esDuenio} paraPago={paraPago} />;
}

export default function PaginaClientes({ searchParams }: PageProps<"/clientes">) {
  return (
    <>
      <h1 className="text-display compu:text-h1-compu">Clientes</h1>
      <Suspense fallback={<SkeletonLista filas={6} />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}
