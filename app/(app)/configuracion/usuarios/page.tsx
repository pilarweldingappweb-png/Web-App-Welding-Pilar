import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/ui/LinkText";
import { SkeletonLista } from "@/components/ui/Skeleton";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { GestionUsuarios, type UsuarioFila } from "./GestionUsuarios";

export const metadata: Metadata = { title: "Usuarios" };

async function Lista() {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, nombre, usuario, rol, activo")
    .order("rol")
    .order("nombre");
  if (error) throw error;
  const usuarios: UsuarioFila[] = data ?? [];
  return <GestionUsuarios usuarios={usuarios} />;
}

export default function PaginaUsuarios() {
  return (
    <>
      <BackLink href="/configuracion" texto="Configuración" className="compu:hidden" />
      <div className="flex flex-col gap-1.5">
        <h1 className="text-display compu:text-h1-compu">Usuarios</h1>
        <p className="text-cuerpo text-tinta-media">
          Quién puede entrar a la app. El empleado entra con su usuario, sin mail.
        </p>
      </div>
      {/* Mismo ancho que las demás secciones de Configuración. */}
      <div className="flex flex-col gap-4">
        <Suspense fallback={<SkeletonLista />}>
          <Lista />
        </Suspense>
      </div>
    </>
  );
}
