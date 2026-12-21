"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useAvisosNuevos } from "@/components/layout/useAvisosNuevos";
import { Barcode } from "lucide-react";
import { cn } from "@/lib/cn";

// Rediseño 18/12: Recorrido y Avisos (con globito) también en la barra; Tandas y Configuración, en el menú de la cuenta.
const LINKS_DUENIO = [
  { href: "/", texto: "Hoy" },
  { href: "/tubos", texto: "Tubos" },
  { href: "/clientes", texto: "Clientes" },
  // Mapa y recorrido en una sola pantalla (19/12).
  { href: "/mapa", texto: "Mapa y recorrido" },
  { href: "/cobros", texto: "Cobros" },
  { href: "/avisos", texto: "Avisos" },
] as const;
// El empleado ve lo mismo que en su celu (21/12): sin Tubos, Mapa ni Cobros, que son del dueño.
const LINKS_EMPLEADO = [
  { href: "/", texto: "Hoy" },
  { href: "/escanear", texto: "Escanear" },
  { href: "/camion", texto: "Camión" },
  { href: "/clientes", texto: "Clientes" },
  { href: "/avisos", texto: "Avisos" },
] as const;
// Mientras se sabe quién entró: solo lo que tienen los dos.
const LINKS_COMUNES = [
  { href: "/", texto: "Hoy" },
  { href: "/clientes", texto: "Clientes" },
  { href: "/avisos", texto: "Avisos" },
] as const;

/** Adónde lleva un código de tubo: al dueño, a su hoja de vida; al empleado, a «¿Qué hacés con este tubo?». */
export function destinoCodigo(codigo: string, empleado: boolean): string {
  return empleado ? `/escanear?codigo=${encodeURIComponent(codigo)}` : `/tubos?buscar=${encodeURIComponent(codigo)}&abrir=1`;
}

function activo(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Barra de compu (§5.4): azul marino con el logo original, links y buscador de tubos.
 * El lector USB escribe en el buscador y manda Enter (§9 compu). Se acomoda en varias líneas si no entra.
 */
type PropsNav = {
  pathnameFijo?: string;
  accion?: ReactNode;
  /** true: empleado; false: dueño; sin dato (mientras carga la sesión): solo lo común. */
  empleado?: boolean;
};

export function TopNav({ pathnameFijo, accion, empleado }: PropsNav) {
  return pathnameFijo === undefined ? (
    <TopNavConRuta accion={accion} empleado={empleado} />
  ) : (
    <TopNavVista pathname={pathnameFijo} accion={accion} empleado={empleado} />
  );
}

function TopNavConRuta({ accion, empleado }: Omit<PropsNav, "pathnameFijo">) {
  return <TopNavVista pathname={usePathname()} accion={accion} empleado={empleado} />;
}

function TopNavVista({ pathname, accion, empleado }: Omit<PropsNav, "pathnameFijo"> & { pathname: string }) {
  const links = empleado === undefined ? LINKS_COMUNES : empleado ? LINKS_EMPLEADO : LINKS_DUENIO;
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  // El contador de avisos se pide solo en la compu (en el celu lo pide el menú de abajo).
  const [esCompu, setEsCompu] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 64rem)");
    const ver = () => setEsCompu(m.matches);
    ver();
    m.addEventListener("change", ver);
    return () => m.removeEventListener("change", ver);
  }, []);
  const { nuevos } = useAvisosNuevos(pathname, esCompu);

  function buscar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const texto = busqueda.trim();
    if (!texto) return;
    router.push(destinoCodigo(texto, empleado === true));
  }

  return (
    <header className="border-b border-divisor bg-tarjeta text-tinta">
      {/* gap-x-4: con "Menú" en el botón de la cuenta, el buscador cortaba "Código del tubo" a 1440 px (20/12). */}
      <div className="mx-auto flex max-w-[80rem] flex-wrap items-center gap-x-4 gap-y-3 px-8 py-3.5">
        <Link href="/" className="shrink-0 rounded-boton-s hover:opacity-80 active:opacity-70" aria-label="Welding Pilar, ir a Hoy">
          <Image
            src="/marca/logo-welding-pilar-sin-bajada.png"
            alt="Welding Pilar"
            width={600}
            height={164}
            priority
            className="h-12 w-auto min-w-[10rem]"
          />
        </Link>
        <nav aria-label="Menú principal" className="flex flex-wrap gap-1">
          {links.map(({ href, texto }) => {
            const esActivo = activo(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={esActivo ? "page" : undefined}
                className={cn(
                  "flex min-h-12 items-center gap-1.5 rounded-boton-s px-3 text-cuerpo font-bold",
                  esActivo ? "text-accion underline decoration-[3px] underline-offset-[10px]" : "text-tinta-media hover:bg-hover",
                )}
              >
                {texto}
                {href === "/avisos" && nuevos > 0 && (
                  <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-peligro px-1.5 text-minimo font-bold text-blanco no-underline">
                    {nuevos > 99 ? "99+" : nuevos}
                    <span className="sr-only">{nuevos === 1 ? " aviso nuevo" : " avisos nuevos"}</span>
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        {/* Un solo buscador por pantalla: en Tubos manda el de la lista (que también acepta el lector). */}
        {pathname !== "/tubos" && (
        <form
          role="search"
          onSubmit={buscar}
          className="ml-auto flex min-w-0 flex-1 basis-60 items-center gap-2 rounded-boton-m border border-borde-campo bg-tarjeta p-1.5 pl-3.5 text-tinta focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-accion compu:max-w-[25rem]"
        >
          <Barcode aria-hidden className="size-5.5 shrink-0 text-tinta-media" />
          <label htmlFor="buscar-tubo" className="sr-only">
            Buscar un tubo por código o número grabado
          </label>
          <input
            id="buscar-tubo"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Código del tubo"
            autoComplete="off"
            className="h-12 min-w-0 flex-1 bg-transparent text-cuerpo placeholder:text-tinta-suave focus-visible:outline-none"
          />
          <button
            type="submit"
            className="min-h-12 shrink-0 rounded-boton-s bg-marca-oscuro px-4 text-boton-s font-bold text-blanco hover:bg-marca-oscuro-hover active:translate-y-0.5"
          >
            Buscar
          </button>
        </form>
        )}
        <div className={cn(pathname === "/tubos" && "ml-auto")}>{accion}</div>
      </div>
    </header>
  );
}
