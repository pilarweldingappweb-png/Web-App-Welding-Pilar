import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { destinoSeguro } from "@/lib/acceso";
import { frase } from "@/lib/errores";
import { FormLogin } from "./FormLogin";

export const metadata: Metadata = { title: "Entrar" };

const AVISOS: Record<string, string> = {
  desactivado: frase("desactivado"),
  intentos: "Pusiste mal la clave 5 veces. Entrá con tu mail o usuario y contraseña, y creá una clave nueva.",
  olvido: "Entrá con tu mail o usuario y contraseña. Después creás una clave nueva.",
  salir: "Cerraste la sesión.",
};

async function Contenido({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  const motivo = typeof params.motivo === "string" ? params.motivo : undefined;
  const volver = destinoSeguro(typeof params.volver === "string" ? params.volver : null);
  return <FormLogin aviso={motivo ? AVISOS[motivo] : undefined} volver={volver} />;
}

export default function PaginaLogin({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-display">Entrar</h1>
        <p className="text-cuerpo text-sobre-oscuro-suave">Con tu mail o usuario y tu contraseña.</p>
      </div>
      <Suspense
        fallback={
          <div className="flex flex-col gap-5" aria-busy>
            <Skeleton className="h-22 w-full" />
            <Skeleton className="h-22 w-full" />
            <Skeleton className="h-15 w-full" />
          </div>
        }
      >
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}
