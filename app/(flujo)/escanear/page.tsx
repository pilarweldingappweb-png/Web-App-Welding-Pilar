import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { sesionActual, supabaseServidor } from "@/lib/supabase/servidor";
import { esquemaVisita } from "@/lib/visita";
import { EscanearCliente } from "./EscanearCliente";
import { nombreParaMostrar } from "@/lib/nombre-cliente";

export const metadata: Metadata = { title: "Escanear" };

function texto(valor: string | string[] | undefined): string | null {
  return typeof valor === "string" && /^[0-9a-f-]{36}$/i.test(valor) ? valor : null;
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/escanear">["searchParams"] }) {
  const [sesion, params] = await Promise.all([sesionActual(), searchParams]);
  if (!sesion) redirect("/login");
  const supabase = await supabaseServidor();
  const visitaId = texto(params.visita);
  const [{ data: plazosCrudo }, { data: visitaCruda }] = await Promise.all([
    supabase.rpc("plazos_prueba"),
    visitaId ? supabase.rpc("detalle_visita", { p_visita: visitaId }) : Promise.resolve({ data: null }),
  ]);
  const clienteId = texto(params.cliente);
  const { data: cli } = clienteId ? await supabase.from("clientes").select("nombre").eq("id", clienteId).maybeSingle() : { data: null };
  const plazos = plazosCrudo as { aviso?: number; entrega?: number } | null;
  // Modo visita (benchmarking UX 1.1): la cámara queda abierta con el cliente y los tubos de la visita.
  const v = visitaCruda ? esquemaVisita.safeParse(visitaCruda) : null;
  if (v?.success && !v.data.abierta && v.data.remito_id) redirect(`/remitos/${v.data.remito_id}`);
  const enCurso =
    v?.success && v.data.abierta
      ? {
          id: v.data.id,
          clienteId: v.data.cliente.id,
          clienteNombre: nombreParaMostrar(v.data.cliente.nombre),
          items: v.data.items.map((i) => ({ tuboId: i.tubo_id, codigo: i.codigo, gas: i.gas, accion: i.accion })),
        }
      : null;
  return (
    <EscanearCliente
      // Next conserva la pantalla al navegar: con otro código (o el teclado directo) tiene que arrancar de cero.
      key={`${typeof params.codigo === "string" ? params.codigo : ""}|${params.manual === "1"}|${texto(params.listo) ?? ""}`}
      esDuenio={sesion.rol === "duenio"}
      plazos={{ aviso: plazos?.aviso ?? 60, entrega: plazos?.entrega ?? 30 }}
      enCurso={enCurso}
      visita={visitaId}
      recienListo={texto(params.listo)}
      cliente={clienteId}
      clienteNombre={cli?.nombre ? nombreParaMostrar(cli.nombre) : null}
      censo={params.censo === "1" && sesion.rol === "duenio"}
      diagnostico={params.debug === "1" && sesion.rol === "duenio"}
      abrirManual={params.manual === "1"}
      codigoInicial={typeof params.codigo === "string" && params.codigo.length <= 40 ? params.codigo : null}
    />
  );
}

export default function PaginaEscanear({ searchParams }: PageProps<"/escanear">) {
  return (
    <Suspense fallback={<div className="fixed inset-0 z-50 bg-tinta" aria-busy />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}
