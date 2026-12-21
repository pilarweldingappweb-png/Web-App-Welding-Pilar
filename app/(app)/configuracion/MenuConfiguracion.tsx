"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Building2, CalendarClock, Flame, LayoutList, Tag, Users } from "lucide-react";
import { cn } from "@/lib/cn";

const ITEMS = [
  // Primero el resumen: Configuración abría en "En esta computadora", media pantalla vacía (auditoría UX 20/12).
  { href: "/configuracion", texto: "Resumen", Icono: LayoutList },
  { href: "/configuracion/negocio", texto: "Tu negocio", Icono: Building2 },
  { href: "/configuracion/precios", texto: "Precios", Icono: Tag },
  { href: "/configuracion/alquiler", texto: "Alquiler", Icono: CalendarClock },
  { href: "/configuracion/gases", texto: "Tipos de gas", Icono: Flame },
  { href: "/configuracion/avisos", texto: "Avisos", Icono: Bell },
  { href: "/configuracion/usuarios", texto: "Usuarios", Icono: Users },
] as const;

/** Compu (rediseño 18/12): las secciones de Configuración en un menú a la izquierda; la elegida, a la derecha. */
export function MenuConfiguracion() {
  const pathname = usePathname();
  return (
    <nav aria-label="Secciones de Configuración" className="flex flex-col gap-1">
      <p className="px-3 pb-2 text-h1-compu font-bold whitespace-nowrap">Configuración</p>
      {ITEMS.map(({ href, texto, Icono }) => {
        const activo = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={activo ? "page" : undefined}
            className={cn(
              "flex min-h-12 items-center gap-3 rounded-boton-s px-3 text-cuerpo font-bold",
              activo ? "bg-seleccion text-marca-oscuro shadow-[inset_0.25rem_0_0_var(--color-marca-oscuro)]" : "text-tinta-media hover:bg-hover",
            )}
          >
            <Icono aria-hidden className="size-5 shrink-0" />
            {texto}
          </Link>
        );
      })}
    </nav>
  );
}
