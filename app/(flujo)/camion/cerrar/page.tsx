import type { Metadata } from "next";
import { Suspense } from "react";
import { esquemaCamion } from "@/lib/camion";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { CerrarDia } from "./CerrarDia";

export const metadata: Metadata = { title: "Cerrar el día" };

async function Contenido() {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase.rpc("estado_camion");
  if (error) throw error;
  return <CerrarDia esperados={esquemaCamion.parse(data).arriba} />;
}

export default function PaginaCerrarDia() {
  return (
    <Suspense fallback={<div className="fixed inset-0 z-50 bg-tinta" aria-busy />}>
      <Contenido />
    </Suspense>
  );
}
