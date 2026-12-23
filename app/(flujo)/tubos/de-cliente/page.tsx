import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/ui/LinkText";
import { SkeletonLista } from "@/components/ui/Skeleton";
import { normalizarCodigo } from "@/lib/codigo";
import { nombreParaMostrar } from "@/lib/nombre-cliente";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import { esquemaVisita } from "@/lib/visita";
import { FormTuboCliente } from "./FormTuboCliente";

export const metadata: Metadata = { title: "Tubo de un cliente" };

const UUID = /^[0-9a-f-]{36}$/i;

/**
 * Tubo que no es nuestro (Rubén, 23/12): se carga a mano, con número o sin número. La usan el dueño y el
 * empleado: en la calle, un cliente entrega un tubo suyo y hay que poder sumarlo a la visita.
 */
async function Contenido({ searchParams }: { searchParams: PageProps<"/tubos/de-cliente">["searchParams"] }) {
  const [sesion, sp] = await Promise.all([sesionActual(), searchParams]);
  if (!sesion) redirect("/login");
  const supabase = await supabaseServidor();
  const visitaId = typeof sp.visita === "string" && UUID.test(sp.visita) ? sp.visita : null;
  const [{ data: gases, error }, { data: clientes, error: errorClientes }, { data: visitaCruda }] = await Promise.all([
    supabase.from("tipos_gas").select("id, nombre").eq("activo", true).order("nombre"),
    supabase.from("v_cliente_publico").select("id, nombre").order("nombre"),
    visitaId ? supabase.rpc("detalle_visita", { p_visita: visitaId }) : Promise.resolve({ data: null }),
  ]);
  if (error) throw error;
  if (errorClientes) throw errorClientes;
  const v = visitaCruda ? esquemaVisita.safeParse(visitaCruda) : null;
  const visita = v?.success && v.data.abierta ? { id: v.data.id, clienteId: v.data.cliente.id } : null;
  const codigo = typeof sp.codigo === "string" ? normalizarCodigo(sp.codigo).slice(0, 20) : "";
  return (
    <>
      <BackLink href={visita ? `/escanear?visita=${visita.id}` : sesion.rol === "duenio" ? "/tubos" : "/escanear"} texto={!visita && sesion.rol === "duenio" ? "Tubos" : "Volver"} />
      <h1 className="text-display compu:text-h1-compu">Tubo de un cliente</h1>
      <FormTuboCliente
        // Con otro código u otra entrega arranca de cero (Next conserva la pantalla al navegar).
        key={`${visita?.id ?? ""}|${codigo}`}
        gases={gases ?? []}
        clientes={(clientes ?? []).flatMap((c) => (c.id && c.nombre ? [{ id: c.id, nombre: nombreParaMostrar(c.nombre) }] : []))}
        visita={visita}
        numeroInicial={codigo}
      />
    </>
  );
}

export default function PaginaTuboDeCliente({ searchParams }: PageProps<"/tubos/de-cliente">) {
  return (
    <Suspense fallback={<SkeletonLista filas={5} />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}
