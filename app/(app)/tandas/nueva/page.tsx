import type { Metadata } from "next";
import { Suspense } from "react";
import { addDays, format } from "date-fns";
import { ConCostado } from "@/components/layout/ConCostado";
import { BackLink } from "@/components/ui/LinkText";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { hoyAr } from "@/lib/fechas";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { FormTanda } from "./FormTanda";

export const metadata: Metadata = { title: "Tanda nueva" };

/** Compu: qué hay en el galpón para mandar, al costado del formulario (19/12: antes campos de 1200 px). */
async function ParaMandar() {
  const supabase = await supabaseServidor();
  const { data: cfg } = await supabase.from("negocio_config").select("aviso_ph_dias").maybeSingle();
  const limite = format(addDays(new Date(`${hoyAr()}T12:00:00-03:00`), cfg?.aviso_ph_dias ?? 60), "yyyy-MM-dd");
  const [{ count: vacios }, { count: prueba }] = await Promise.all([
    supabase.from("tubos").select("id", { count: "exact", head: true }).eq("estado", "galpon_vacio"),
    supabase.from("tubos").select("id", { count: "exact", head: true }).neq("estado", "baja").lte("ph_vence", limite),
  ]);
  return (
    <>
      <h2 className="text-h2">Para mandar</h2>
      <div className="grid grid-cols-2 gap-3">
        <StatTile orden="arriba" cifra={vacios ?? 0} etiqueta="Vacíos para recargar" href="/tubos?filtro=galpon_vacio" />
        <StatTile orden="arriba" cifra={prueba ?? 0} etiqueta="Con la prueba vencida o por vencer" href="/tubos?filtro=ph" />
      </div>
    </>
  );
}

export default function PaginaTandaNueva() {
  return (
    <>
      <BackLink href="/tandas" texto="Tandas" />
      <ConCostado
        costado={
          <Suspense fallback={<Skeleton className="h-36 w-full" />}>
            <ParaMandar />
          </Suspense>
        }
      >
        <h1 className="text-display compu:text-h1-compu">Tanda nueva</h1>
        <FormTanda />
      </ConCostado>
    </>
  );
}
