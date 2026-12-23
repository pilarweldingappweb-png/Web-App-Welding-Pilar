import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, LinkText } from "@/components/ui/LinkText";
import { SkeletonLista } from "@/components/ui/Skeleton";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { AltaTanda } from "./AltaTanda";

export const metadata: Metadata = { title: "Agregar tubos" };

async function Contenido({ searchParams }: { searchParams: PageProps<"/tubos/nuevo">["searchParams"] }) {
  const params = await searchParams;
  const supabase = await supabaseServidor();
  const { data: gases, error } = await supabase.from("tipos_gas").select("id, nombre").eq("activo", true).order("nombre");
  if (error) throw error;
  // Desde Escanear ("Este tubo no está cargado · Darlo de alta"): el código entra ya agregado a la lista.
  return <AltaTanda gases={gases ?? []} codigoInicial={typeof params.codigo === "string" ? params.codigo : ""} />;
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
