"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, House, MapPin, ScanLine, Truck, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

type Item = { href: string; texto: string; Icono: LucideIcon };

const IZQUIERDA: Item[] = [
  { href: "/", texto: "Hoy", Icono: House },
  { href: "/mapa", texto: "Mapa", Icono: MapPin },
];
// El empleado no usa el mapa (es del dueño): en ese lugar va su camión.
const IZQUIERDA_EMPLEADO: Item[] = [
  { href: "/", texto: "Hoy", Icono: House },
  { href: "/camion", texto: "Camión", Icono: Truck },
];
const DERECHA: Item[] = [
  { href: "/clientes", texto: "Clientes", Icono: Users },
  { href: "/avisos", texto: "Avisos", Icono: Bell },
];

function activo(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Menú inferior de 88 px fijo (§5.4): Hoy, Mapa, Escanear (botón central de 68 px que sobresale 30 px),
 * Clientes y Avisos con contador.
 */
export function BottomNav({ avisos = 0, pathnameFijo, empleado }: { avisos?: number; pathnameFijo?: string; empleado?: boolean }) {
  return pathnameFijo === undefined ? (
    <BottomNavConRuta avisos={avisos} empleado={empleado} />
  ) : (
    <BottomNavVista avisos={avisos} pathname={pathnameFijo} empleado={empleado} />
  );
}

function BottomNavConRuta({ avisos, empleado }: { avisos: number; empleado: boolean | undefined }) {
  return <BottomNavVista avisos={avisos} pathname={usePathname()} empleado={empleado} />;
}

/** `empleado` sin dato (mientras carga la sesión): el segundo lugar queda vacío, para no mostrar algo que no le toca. */
function BottomNavVista({ avisos, pathname, empleado }: { avisos: number; pathname: string; empleado: boolean | undefined }) {

  function renderItem({ href, texto, Icono }: Item) {
    const esActivo = activo(pathname, href);
    const conContador = href === "/avisos" && avisos > 0;
    return (
      <Link
        key={href}
        href={href}
        aria-current={esActivo ? "page" : undefined}
        // Es el total de cosas para atender (§8.4), no "sin ver": baja cuando se resuelven, no al entrar.
        aria-label={conContador ? `${texto}: ${avisos > 99 ? "99+" : avisos} ${avisos === 1 ? "nuevo" : "nuevos"}` : undefined}
        className={cn(
          "relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-minimo font-bold",
          esActivo ? "text-accion" : "text-tinta-media font-normal",
        )}
      >
        <span className="relative flex h-8 w-14 items-center justify-center">
          <Icono aria-hidden className="size-7" strokeWidth={2.2} />
          {conContador && (
            <span
              aria-hidden
              className="absolute -top-2 -right-3 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-tarjeta bg-peligro px-1 text-minimo leading-none font-extrabold text-blanco"
            >
              {avisos > 99 ? "99+" : avisos}
            </span>
          )}
        </span>
        <span>{texto}</span>
      </Link>
    );
  }

  return (
    <nav
      aria-label="Menú principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-divisor bg-tarjeta pb-seguro shadow-hoja compu:hidden"
    >
      <div className="mx-auto flex h-22 max-w-[30rem] items-stretch px-1">
        {empleado === undefined ? (
          <>
            {renderItem(IZQUIERDA[0]!)}
            <div aria-hidden className="flex-1" />
          </>
        ) : (
          (empleado ? IZQUIERDA_EMPLEADO : IZQUIERDA).map(renderItem)
        )}
        <div className="relative flex flex-1 justify-center">
          <Link
            href="/escanear"
            aria-label="Escanear un tubo"
            className="absolute -top-7.5 flex size-17 items-center justify-center rounded-full bg-accion text-blanco shadow-accion ring-6 ring-papel transition-transform active:translate-y-0.5 hover:bg-accion-hover"
          >
            <ScanLine aria-hidden className="size-8" strokeWidth={2.4} />
          </Link>
        </div>
        {DERECHA.map(renderItem)}
      </div>
    </nav>
  );
}
