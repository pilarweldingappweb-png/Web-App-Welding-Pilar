import { Suspense, type ReactNode } from "react";
import { BottomNav } from "@/components/ui/BottomNav";
import { TopNav } from "@/components/ui/TopNav";
import { BottomNavAvisos } from "./BottomNavAvisos";
import { LectorGlobal } from "./LectorGlobal";
import { PrecargarLector } from "@/components/features/escaneo/PrecargarLector";
import { cn } from "@/lib/cn";
import { sesionActual } from "@/lib/supabase/servidor";

type AppShellProps = {
  children: ReactNode;
  /** Cantidad de avisos para el contador del menú. */
  avisos?: number;
  /** Pantallas de flujo (escanear, firmar, confirmar): sin menú inferior, con `BackLink` (§5.5). */
  flujo?: boolean;
  /** Menú de la cuenta para la barra de compu. */
  menu?: ReactNode;
};

/**
 * Estructura común de todas las pantallas (§5.5).
 * - Celu (< 1024 px): contenido de ancho de diseño 390 px, padding lateral de 20 px y `BottomNav` fijo.
 *   En tablet (768–1023 px) la columna llega a 640 px, centrada.
 * - Compu (≥ 1024 px): `TopNav` y contenido con `max-width: 1280px` y padding de 32 px.
 */
export function AppShell({ children, avisos = 0, flujo = false, menu }: AppShellProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <PrecargarLector />
      {/* El lector espera a saber quién entró; mientras, el script de `lib/teclas-previas.ts` guarda lo escaneado. */}
      {!flujo && (
        <Suspense fallback={null}>
          <LectorSesion />
        </Suspense>
      )}
      {/* Con el teclado (compu), el primer Tab permite saltar el menú (WCAG 2.4.1). Invisible hasta tener el foco. */}
      <a
        href="#contenido"
        className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-3 focus-visible:left-3 focus-visible:z-[60] focus-visible:rounded-boton-m focus-visible:bg-tarjeta focus-visible:px-5 focus-visible:py-3 focus-visible:text-cuerpo focus-visible:font-bold focus-visible:text-tinta"
      >
        Saltar al contenido
      </a>
      {/* Zona del notch o la cámara (iPhone con viewport-fit=cover): del mismo color sólido que la pantalla,
          para que el contenido no se vea pasar por detrás (Tarea 3). */}
      <div aria-hidden className="fixed inset-x-0 top-0 z-50 h-[env(safe-area-inset-top)] bg-papel compu:hidden" />
      <div className="hidden compu:block">
        {/* En rutas con parámetros la dirección se conoce recién al pedirla: mientras, sin ítem marcado. */}
        <Suspense fallback={<TopNav pathnameFijo="" accion={menu} />}>
          <TopNavSesion accion={menu} />
        </Suspense>
      </div>
      <main
        id="contenido"
        tabIndex={-1}
        className={cn(
          // Entre 768 y 1023 px (tablet) el diseño del celu se estira hasta 640 px, centrado.
          "mx-auto flex w-full max-w-[30rem] flex-1 flex-col gap-4 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] min-[48rem]:max-w-[40rem]",
          "compu:gap-6 compu:px-8 compu:pt-8 compu:pb-12",
          // Flujos (cargar factura, cliente nuevo, escanear…): en compu, columna de 640 px centrada; un campo de 1150 px no se lee.
          // Contenedor único en compu (rediseño 18/12): 1280 px y los mismos márgenes que la barra de arriba en todas
          // las pantallas. En los flujos, el contenido se queda en 640 px alineado a la izquierda (un campo de 1150 px
          // no se lee), salvo lo marcado `flujo-ancho` (Agregar tubos) y las capas fijas (escáner a pantalla completa).
          flujo ? "pb-8 compu:max-w-[80rem] compu:[&>*:not(.flujo-ancho,.fixed)]:max-w-[40rem]" : "pb-[calc(7.5rem+env(safe-area-inset-bottom))] compu:max-w-[80rem]",
        )}
      >
        {children}
      </main>
      {!flujo && (
        <Suspense fallback={<BottomNav avisos={avisos} pathnameFijo="" />}>
          <BottomNavSesion />
        </Suspense>
      )}
    </div>
  );
}

/** Barras con lo que le toca a cada uno: el empleado no ve Tubos, Mapa ni Cobros (§7, 21/12). */
async function TopNavSesion({ accion }: { accion?: ReactNode }) {
  const sesion = await sesionActual();
  return <TopNav accion={accion} empleado={sesion ? sesion.rol !== "duenio" : undefined} />;
}

async function LectorSesion() {
  const sesion = await sesionActual();
  return <LectorGlobal empleado={sesion?.rol !== "duenio"} />;
}

async function BottomNavSesion() {
  const sesion = await sesionActual();
  return <BottomNavAvisos empleado={sesion?.rol !== "duenio"} />;
}

/** Vista en dos columnas de compu (§5.5): principal y costado, que pasa abajo si no entra. */
export function DosColumnas({ principal, costado }: { principal: ReactNode; costado: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_35rem] flex-col gap-6">{principal}</div>
      <aside className="flex min-w-0 flex-[1_1_18.75rem] flex-col gap-6">{costado}</aside>
    </div>
  );
}
