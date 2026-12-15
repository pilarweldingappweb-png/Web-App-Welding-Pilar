import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/ui/LinkText";
import { FormRecuperar } from "./FormRecuperar";

export const metadata: Metadata = { title: "Me olvidé la contraseña" };

async function Aviso({ searchParams }: { searchParams: PageProps<"/recuperar">["searchParams"] }) {
  const vencido = (await searchParams).vencido === "1";
  return <FormRecuperar vencido={vencido} />;
}

export default function PaginaRecuperar({ searchParams }: PageProps<"/recuperar">) {
  return (
    <>
      <BackLink href="/login" texto="Entrar" />
      <div className="flex flex-col gap-1.5">
        <h1 className="text-display">Me olvidé la contraseña</h1>
        <p className="text-cuerpo text-sobre-oscuro-suave">Si sos el dueño, te mandamos un mail con un link para poner una nueva.</p>
      </div>
      <Suspense fallback={null}>
        <Aviso searchParams={searchParams} />
      </Suspense>
    </>
  );
}
