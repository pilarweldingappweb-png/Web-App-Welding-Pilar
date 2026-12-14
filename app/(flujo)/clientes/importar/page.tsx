import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { z } from "zod";
import { BackLink } from "@/components/ui/LinkText";
import { Skeleton } from "@/components/ui/Skeleton";
import type { ClienteExistente, Destino } from "@/lib/importar-clientes";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import { ImportarClientes } from "./ImportarClientes";

export const metadata: Metadata = { title: "Cargar varios clientes" };

async function Contenido() {
  const sesion = await sesionActual();
  if (!sesion) redirect("/login");
  if (sesion.rol !== "duenio") redirect("/");
  const supabase = await supabaseServidor();
  const [{ data, error }, { data: config }] = await Promise.all([
    supabase.from("clientes").select("id, nombre, cuit, direccion, telefono_e164, email, localidad, condicion_iva, razon_social, contacto, lat"),
    supabase.from("negocio_config").select("mapeo_columnas").eq("id", 1).maybeSingle(),
  ]);
  if (error) throw error;
  // Para marcar "Ya existe" y ofrecer completar lo que falta. La base lo vuelve a revisar al guardar.
  const existentes: ClienteExistente[] = (data ?? []).map((c) => ({
    id: c.id,
    nombre: c.nombre,
    cuit: c.cuit,
    direccion: c.direccion,
    telefono: c.telefono_e164,
    email: c.email,
    localidad: c.localidad,
    condicionIva: c.condicion_iva,
    razonSocial: c.razon_social,
    contacto: c.contacto,
    conUbicacion: c.lat !== null,
  }));
  const mapeo = z.record(z.string(), z.string()).catch({}).parse(config?.mapeo_columnas ?? {}) as Record<string, Destino>;
  return <ImportarClientes existentes={existentes} mapeoGuardado={mapeo} />;
}

/** Clientes → "Cargar varios" (Tarea 5; QA 14/12): planillas, facturas de ARCA en PDF y el .txt de ventas. */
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
