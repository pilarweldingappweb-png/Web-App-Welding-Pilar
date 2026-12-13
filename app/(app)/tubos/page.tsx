import type { Metadata } from "next";
import { BackLink } from "@/components/ui/LinkText";
import { Suspense } from "react";
import { SkeletonLista } from "@/components/ui/Skeleton";
import { redirect } from "next/navigation";
import { normalizarCodigo } from "@/lib/codigo";
import { hoyAr } from "@/lib/fechas";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { esFiltro } from "./filtros";
import { ListaTubos, type FilaTubo } from "./ListaTubos";

export const metadata: Metadata = { title: "Tubos" };

async function Contenido({ searchParams }: { searchParams: PageProps<"/tubos">["searchParams"] }) {
  const sp = await searchParams;
  const supabase = await supabaseServidor();
  const [{ data, error }, { data: cfg }] = await Promise.all([
    supabase.from("tubos").select("id, codigo, numero_grabado, estado, desde, ph_vence, capacidad, tipos_gas(nombre), clientes(nombre)").order("codigo"),
    supabase.from("negocio_config").select("aviso_ph_dias").maybeSingle(),
  ]);
  if (error) throw error;
  // Buscador de la compu y lector USB (prueba 9.2): si el código coincide con un solo tubo, se abre su ficha.
  const buscado = typeof sp.buscar === "string" ? normalizarCodigo(sp.buscar) : "";
  if (sp.abrir === "1" && buscado) {
    const exactos = (data ?? []).filter((t) => t.codigo.toUpperCase() === buscado || t.numero_grabado === buscado);
    if (exactos.length === 1) redirect(`/tubos/${exactos[0]!.id}`);
  }
  const filas: FilaTubo[] = (data ?? []).map((t) => ({
    id: t.id,
    codigo: t.codigo,
    numeroGrabado: t.numero_grabado,
    estado: t.estado,
    desde: t.desde,
    phVence: t.ph_vence,
    capacidad: t.capacidad,
    gas: t.tipos_gas?.nombre ?? "",
    cliente: t.clientes?.nombre ?? null,
  }));
  return (
    <ListaTubos
      tubos={filas}
      hoy={hoyAr()}
      avisoPhDias={cfg?.aviso_ph_dias ?? 60}
      buscarInicial={typeof sp.buscar === "string" ? sp.buscar : ""}
      filtroInicial={esFiltro(sp.filtro) ? sp.filtro : "todos"}
    />
  );
}

export default function PaginaTubos({ searchParams }: PageProps<"/tubos">) {
  return (
    <>
      {/* En el celu estas pantallas no están en el menú de abajo: "Hoy" para volver (en la compu está la barra de arriba). */}
      <BackLink href="/" texto="Hoy" className="compu:hidden" />
      <h1 className="text-display compu:text-h1-compu">Tubos</h1>
      <Suspense fallback={<SkeletonLista filas={6} />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}
