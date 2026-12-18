import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { BloqueoClave } from "@/components/layout/BloqueoClave";
import { MenuSesion } from "@/components/layout/MenuSesion";

/**
 * Layout de la app. Las guardas de sesión, clave y rol corren en `proxy.ts` (§7);
 * acá se vuelve a pedir la clave por inactividad (§8.6).
 */
export default function LayoutApp({ children }: LayoutProps<"/">) {
  return (
    <AppShell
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
