import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { Catalogo } from "./Catalogo";

export const metadata: Metadata = { title: "Componentes" };

/**
 * Catálogo del sistema de diseño (Fase 0, §14). Se ve en local y en los deploys de preview;
 * en producción no existe.
 */
export default function PaginaComponentes() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return (
    <AppShell avisos={7}>
      <Catalogo />
    </AppShell>
  );
}
