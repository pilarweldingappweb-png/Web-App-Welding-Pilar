import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { sesionActual } from "@/lib/supabase/servidor";
import { EscanearCliente } from "./EscanearCliente";

export const metadata: Metadata = { title: "Escanear" };

function texto(valor: string | string[] | undefined): string | null {
  return typeof valor === "string" && /^[0-9a-f-]{36}$/i.test(valor) ? valor : null;
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/escanear">["searchParams"] }) {
  const [sesion, params] = await Promise.all([sesionActual(), searchParams]);
  if (!sesion) redirect("/login");
  return (
    <EscanearCliente
      esDuenio={sesion.rol === "duenio"}
      visita={texto(params.visita)}
      cliente={texto(params.cliente)}
      censo={params.censo === "1" && sesion.rol === "duenio"}
      diagnostico={params.debug === "1" && sesion.rol === "duenio"}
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
