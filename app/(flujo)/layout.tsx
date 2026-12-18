import { AppShell } from "@/components/layout/AppShell";
import { Suspense } from "react";
import { BloqueoClave } from "@/components/layout/BloqueoClave";
import { MenuSesion } from "@/components/layout/MenuSesion";

/**
 * Pantallas de flujo (escanear, elegir acción y cliente, firmar, listo): sin menú inferior,
 * con "Volver" arriba (§5.5). Las guardas de sesión y rol corren en `proxy.ts`.
 */
export default function LayoutFlujo({ children }: LayoutProps<"/">) {
  return (
    // La barra de la compu es la misma en todas las pantallas, también en los flujos (rediseño 18/12).
    <AppShell
      flujo
      menu={
        <Suspense fallback={null}>
          <MenuSesion desplegable />
        </Suspense>
      }
    >
      <BloqueoClave />
      {children}
    </AppShell>
  );
}
