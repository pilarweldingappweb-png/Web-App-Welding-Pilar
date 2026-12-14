import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AlertRow } from "@/components/ui/AlertRow";
import { BackLink, LinkText } from "@/components/ui/LinkText";
import { Skeleton } from "@/components/ui/Skeleton";
import { telefonoParaMostrar } from "@/lib/telefono";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { FormCliente } from "../../nuevo/FormCliente";
import { DesactivarCliente } from "./DesactivarCliente";

export const metadata: Metadata = { title: "Editar cliente" };

/** Editar los datos del cliente y su ubicación, o desactivarlo (solo dueño: proxy y RLS). */
/**
 * "Completar datos de a uno" (lista de clientes, filtro Faltan datos): los clientes sin teléfono o sin ubicación,
 * por nombre. Devuelve cuántos quedan además de este y cuál sigue después (vuelve a empezar al llegar a la Z).
 */
async function pendientesDeCompletar(actual: { id: string; nombre: string }) {
  const supabase = await supabaseServidor();
  const { data } = await supabase
    .from("clientes")
    .select("id, nombre")
    .eq("activo", true)
    .or("telefono_e164.is.null,lat.is.null,lng.is.null")
    .order("nombre");
  const otros = (data ?? []).filter((c) => c.id !== actual.id);
  const siguiente = otros.find((c) => c.nombre.localeCompare(actual.nombre, "es", { sensitivity: "base" }) > 0) ?? otros[0] ?? null;
  return { siguiente: siguiente?.id ?? null, quedan: otros.length };
}

async function Contenido({ params, searchParams }: PageProps<"/clientes/[id]/editar">) {
  const { id } = await params;
  const completando = (await searchParams).completar === "1";
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await supabaseServidor();
  const [{ data: c }, { count }] = await Promise.all([
    supabase.from("clientes").select("id, nombre, direccion, telefono_e164, contacto, razon_social, cuit, email, localidad, condicion_iva, notas, lat, lng, activo").eq("id", id).maybeSingle(),
    supabase.from("tubos").select("id", { count: "exact", head: true }).eq("cliente_id", id).eq("estado", "cliente"),
  ]);
  if (!c) notFound();
  const completar = completando ? await pendientesDeCompletar(c) : null;
  const falta = [!c.telefono_e164 && "el teléfono", (c.lat == null || c.lng == null) && "la ubicación"].filter(Boolean).join(" y ");
  return (
    <>
      {completar ? (
        <BackLink href="/clientes?filtro=faltan" texto="Terminar" />
      ) : (
        <BackLink href={`/clientes/${id}`} texto="Volver" />
      )}
      <h1 className="text-display compu:text-h1-compu">{completar ? "Completar datos" : "Editar cliente"}</h1>
      {completar && (
        <div className="flex flex-col gap-2">
          <p className="text-cuerpo-l">
            <strong>{c.nombre}</strong>
            {completar.quedan > 0 && (
              <span className="block text-cuerpo text-tinta-media">{completar.quedan === 1 ? "Después queda 1 más." : `Después quedan ${completar.quedan}.`}</span>
            )}
          </p>
          {falta && <AlertRow tono="alerta" titulo={`Le falta ${falta}.`} bajada="Completá lo que sepas y tocá Guardar. Si no lo tenés, salteálo." />}
          {completar.siguiente && (
            <LinkText href={`/clientes/${completar.siguiente}/editar?completar=1`} className="self-start">
              Saltear este cliente
            </LinkText>
          )}
        </div>
      )}
      <FormCliente
        volver={null}
        completar={completar ? { siguiente: completar.siguiente } : null}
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
      {c.activo && !completar && <DesactivarCliente id={c.id} nombre={c.nombre} tubos={count ?? 0} />}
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
