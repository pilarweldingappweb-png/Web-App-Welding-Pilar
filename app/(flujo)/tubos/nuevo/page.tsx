import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, LinkText } from "@/components/ui/LinkText";
import { SkeletonLista } from "@/components/ui/Skeleton";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { AltaTanda } from "./AltaTanda";

const UUID = /^[0-9a-f-]{36}$/i;

export const metadata: Metadata = { title: "Agregar tubos" };

async function Contenido({ searchParams }: { searchParams: PageProps<"/tubos/nuevo">["searchParams"] }) {
  const params = await searchParams;
  const supabase = await supabaseServidor();
  const { data: gases, error } = await supabase.from("tipos_gas").select("id, nombre").eq("activo", true).order("nombre");
  if (error) throw error;
  // Desde Escanear ("Este tubo no está cargado · Darlo de alta"): el código entra ya agregado a la lista.
  const codigo = typeof params.codigo === "string" ? params.codigo : "";
  const contexto = new URLSearchParams();
  for (const k of ["visita", "cliente"] as const) {
    const v = params[k];
    if (typeof v === "string" && UUID.test(v)) contexto.set(k, v);
  }
  return (
    <AltaTanda
      // Next conserva la pantalla al navegar: con otro código tiene que arrancar de cero. Si no, quedaba el "Listo"
      // del tubo anterior y el nuevo no se cargaba (Rubén, 23/12).
      key={codigo}
      gases={gases ?? []}
      codigoInicial={codigo}
      seguir={params.desde === "escanear" ? { contexto: contexto.toString(), enVisita: contexto.has("visita") } : null}
    />
  );
}

export default function PaginaAgregarTubos({ searchParams }: PageProps<"/tubos/nuevo">) {
  // Compu: más ancha que el resto del flujo (40rem), para los datos a la izquierda y los códigos a la derecha.
  return (
    <div className="flujo-ancho flex flex-col gap-4 compu:max-w-[60rem]">
      <BackLink href="/tubos" texto="Tubos" />
      <h1 className="text-display compu:text-h1-compu">Agregar tubos</h1>
      <LinkText href="/tubos/de-cliente" className="self-start">¿El tubo es de un cliente? Cargalo acá</LinkText>
      <Suspense fallback={<SkeletonLista filas={5} />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
