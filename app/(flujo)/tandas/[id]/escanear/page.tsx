import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AlertRow } from "@/components/ui/AlertRow";
import { ButtonLink } from "@/components/ui/Button";
import { BackLink } from "@/components/ui/LinkText";
import { hoyAr } from "@/lib/fechas";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { leerTandas } from "@/lib/tandas-servidor";
import { EscanearTanda } from "./EscanearTanda";

export const metadata: Metadata = { title: "Escanear tanda" };

async function Contenido({ params, searchParams }: PageProps<"/tandas/[id]/escanear">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await supabaseServidor();
  const [tanda] = await leerTandas(supabase, { id });
  if (!tanda) notFound();
  // Una tanda que ya salió no acepta tubos nuevos (la base tampoco): se explica en vez de escanear.
  if (sp.modo !== "vuelta" && tanda.estado !== "armando") {
    return (
      <div className="flex flex-col gap-4">
        <BackLink href="/tandas" texto="Tandas" />
        <h1 className="text-display compu:text-h1-compu">Esta tanda ya salió</h1>
        <AlertRow tono="alerta" titulo="No se le suman tubos." bajada="Los que mandes ahora a recargar o a prueba van a una tanda nueva, que se arma sola." />
        <ButtonLink href="/tandas/nueva" tamanio="L" ancho>
          Armar tanda nueva
        </ButtonLink>
      </div>
    );
  }
  return <EscanearTanda tanda={tanda} modo={sp.modo === "vuelta" ? "vuelta" : "ida"} hoy={hoyAr()} />;
}

export default function PaginaEscanearTanda(props: PageProps<"/tandas/[id]/escanear">) {
  return (
    <Suspense fallback={<div className="fixed inset-0 z-50 bg-tinta" aria-busy />}>
      <Contenido {...props} />
    </Suspense>
  );
}
