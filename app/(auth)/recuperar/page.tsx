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
        <h1 className="text-display">¿Olvidaste tu contraseña?</h1>
      </div>
      <ul className="flex flex-col gap-3 text-cuerpo">
        <li className="rounded-tarjeta bg-hover px-4 py-3">
          <strong>Si sos empleado:</strong> pedile al dueño que te ponga una nueva (Configuración › Usuarios).
        </li>
        <li className="rounded-tarjeta bg-hover px-4 py-3">
          <strong>Si sos el dueño:</strong> escribí tu mail y te mandamos un link para poner una nueva.
        </li>
      </ul>
      <Suspense fallback={null}>
        <Aviso searchParams={searchParams} />
      </Suspense>
    </>
  );
}
