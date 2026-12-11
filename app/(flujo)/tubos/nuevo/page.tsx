import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/ui/LinkText";
import { SkeletonLista } from "@/components/ui/Skeleton";
import { numeroGrabadoDeCodigo, normalizarCodigo } from "@/lib/codigo";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { FormAltaTubo } from "./FormAltaTubo";

export const metadata: Metadata = { title: "Tubo nuevo" };

async function Contenido({ searchParams }: { searchParams: PageProps<"/tubos/nuevo">["searchParams"] }) {
  const params = await searchParams;
  const supabase = await supabaseServidor();
  const { data: gases, error } = await supabase.from("tipos_gas").select("id, nombre").eq("activo", true).order("nombre");
  if (error) throw error;
  const codigo = typeof params.codigo === "string" ? normalizarCodigo(params.codigo) : "";
  return (
    <FormAltaTubo
      gases={gases ?? []}
      codigoInicial={codigo}
      numeroInicial={numeroGrabadoDeCodigo(codigo) ?? (/^\d+$/.test(codigo) ? codigo : "")}
      censo={params.censo === "1"}
    />
  );
}

export default function PaginaTuboNuevo({ searchParams }: PageProps<"/tubos/nuevo">) {
  return (
    <>
      <BackLink href="/escanear?censo=1" texto="Escanear" />
      <h1 className="text-display compu:text-h1-compu">Tubo nuevo</h1>
      <Suspense fallback={<SkeletonLista filas={5} />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}
