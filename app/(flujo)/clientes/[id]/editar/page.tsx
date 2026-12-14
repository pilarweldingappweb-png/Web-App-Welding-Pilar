import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/ui/LinkText";
import { Skeleton } from "@/components/ui/Skeleton";
import { telefonoParaMostrar } from "@/lib/telefono";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { FormCliente } from "../../nuevo/FormCliente";
import { DesactivarCliente } from "./DesactivarCliente";

export const metadata: Metadata = { title: "Editar cliente" };

/** Editar los datos del cliente y su ubicación, o desactivarlo (solo dueño: proxy y RLS). */
async function Contenido({ params }: PageProps<"/clientes/[id]/editar">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await supabaseServidor();
  const [{ data: c }, { count }] = await Promise.all([
    supabase.from("clientes").select("id, nombre, direccion, telefono_e164, contacto, razon_social, cuit, email, localidad, condicion_iva, notas, lat, lng, activo").eq("id", id).maybeSingle(),
    supabase.from("tubos").select("id", { count: "exact", head: true }).eq("cliente_id", id).eq("estado", "cliente"),
  ]);
  if (!c) notFound();
  return (
    <>
      <BackLink href={`/clientes/${id}`} texto="Volver" />
      <h1 className="text-display compu:text-h1-compu">Editar cliente</h1>
      <FormCliente
        volver={null}
        cliente={{
          id: c.id,
          nombre: c.nombre,
          direccion: c.direccion,
          telefono: c.telefono_e164 ? telefonoParaMostrar(c.telefono_e164) : null,
          contacto: c.contacto,
          razonSocial: c.razon_social,
          cuit: c.cuit,
          email: c.email,
          localidad: c.localidad,
          condicionIva: c.condicion_iva,
          notas: c.notas,
          lat: c.lat,
          lng: c.lng,
        }}
      />
      {c.activo && <DesactivarCliente id={c.id} nombre={c.nombre} tubos={count ?? 0} />}
    </>
  );
}

export default function PaginaEditarCliente(props: PageProps<"/clientes/[id]/editar">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Contenido {...props} />
    </Suspense>
  );
}
