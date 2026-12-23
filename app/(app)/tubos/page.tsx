import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { Cabecera } from "@/components/layout/Cabecera";
import { ButtonLink } from "@/components/ui/Button";
import { Suspense } from "react";
import { SkeletonLista } from "@/components/ui/Skeleton";
import { redirect } from "next/navigation";
import { normalizarCodigo } from "@/lib/codigo";
import { hoyAr } from "@/lib/fechas";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { esFiltro } from "./filtros";
import { ListaTubos, type FilaTubo } from "./ListaTubos";
import { nombreParaMostrar } from "@/lib/nombre-cliente";

export const metadata: Metadata = { title: "Tubos" };

async function Contenido({ searchParams }: { searchParams: PageProps<"/tubos">["searchParams"] }) {
  const sp = await searchParams;
  const supabase = await supabaseServidor();
  const [{ data, error }, { data: cfg }] = await Promise.all([
    supabase.from("tubos").select("id, codigo, numero_grabado, estado, desde, ph_vence, capacidad, tipos_gas(nombre), clientes(nombre), tubos_de_clientes(clientes(nombre))").order("codigo"),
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
    cliente: t.clientes?.nombre ? nombreParaMostrar(t.clientes.nombre) : null,
    duenio: t.tubos_de_clientes?.clientes?.nombre ? nombreParaMostrar(t.tubos_de_clientes.clientes.nombre) : null,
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
      {/* Un solo botón: escanear un tubo ya cargado es el botón naranja del menú (celu) o el buscador de arriba (compu). */}
      <Cabecera
        titulo="Tubos"
        volver={{ href: "/", texto: "Hoy" }}
        accion={
          <ButtonLink href="/tubos/nuevo" tamanio="M" className="flex-auto whitespace-nowrap compu:flex-none" icono={<Plus aria-hidden />}>
            Agregar tubos
          </ButtonLink>
        }
      />
      <Suspense fallback={<SkeletonLista filas={6} />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}
