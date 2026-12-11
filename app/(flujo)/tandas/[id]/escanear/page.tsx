import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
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
  return <EscanearTanda tanda={tanda} modo={sp.modo === "vuelta" ? "vuelta" : "ida"} hoy={hoyAr()} />;
}

export default function PaginaEscanearTanda(props: PageProps<"/tandas/[id]/escanear">) {
  return (
    <Suspense fallback={<div className="fixed inset-0 z-50 bg-tinta" aria-busy />}>
      <Contenido {...props} />
    </Suspense>
  );
}
