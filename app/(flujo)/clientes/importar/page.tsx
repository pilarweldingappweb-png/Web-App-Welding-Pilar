import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/ui/LinkText";
import { Skeleton } from "@/components/ui/Skeleton";
import { normalizarNombre } from "@/lib/importar-clientes";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import { ImportarClientes } from "./ImportarClientes";

export const metadata: Metadata = { title: "Cargar varios clientes" };

async function Contenido() {
  const sesion = await sesionActual();
  if (!sesion) redirect("/login");
  if (sesion.rol !== "duenio") redirect("/");
  const supabase = await supabaseServidor();
  const { data, error } = await supabase.from("clientes").select("nombre, cuit");
  if (error) throw error;
  // Para marcar "Ya existe" en la vista previa. La base lo vuelve a revisar al guardar (importar_clientes).
  const nombres = [...new Set((data ?? []).map((c) => normalizarNombre(c.nombre)))];
  const cuits = [...new Set((data ?? []).flatMap((c) => (c.cuit ? [c.cuit.replace(/\D/g, "")] : [])))];
  return <ImportarClientes nombres={nombres} cuits={cuits} />;
}

/** Clientes → "Cargar varios" (Tarea 5): planilla modelo, vista previa y carga en una sola transacción. */
export default function PaginaImportarClientes() {
  return (
    <>
      <BackLink href="/clientes" />
      <h1 className="text-display compu:text-h1-compu">Cargar varios clientes</h1>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Contenido />
      </Suspense>
    </>
  );
}
