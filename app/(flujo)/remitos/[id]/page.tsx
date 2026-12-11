import type { Metadata } from "next";
import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Skeleton } from "@/components/ui/Skeleton";
import { esquemaDatosRemito } from "@/lib/remito-pdf";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { Listo } from "./Listo";

export const metadata: Metadata = { title: "Listo" };

async function urlBase(): Promise<string> {
  const configurada = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (configurada) return configurada;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host") ?? ""}`;
}

async function Contenido({ params }: { params: PageProps<"/remitos/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await supabaseServidor();
  // detalle_remito aplica la misma regla que la RLS: dueño, o el empleado de la visita en el día.
  const { data, error } = await supabase.rpc("detalle_remito", { p_remito: id });
  if (error || !data) notFound();
  const remito = esquemaDatosRemito.parse(data);
  let firmaUrl: string | null = null;
  if (remito.firma_path) {
    const { data: firmada } = await supabaseAdmin().storage.from("firmas").createSignedUrl(remito.firma_path, 600);
    firmaUrl = firmada?.signedUrl ?? null;
  }
  return <Listo remito={remito} firmaUrl={firmaUrl} urlPublica={`${await urlBase()}/r/${remito.token}`} />;
}

export default function PaginaListo({ params }: PageProps<"/remitos/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-[80dvh] w-full" />}>
      <Contenido params={params} />
    </Suspense>
  );
}
