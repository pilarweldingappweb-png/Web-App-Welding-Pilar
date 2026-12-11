import { AppShell } from "@/components/layout/AppShell";
import { BloqueoClave } from "@/components/layout/BloqueoClave";

/**
 * Pantallas de flujo (escanear, elegir acción y cliente, firmar, listo): sin menú inferior,
 * con "Volver" arriba (§5.5). Las guardas de sesión y rol corren en `proxy.ts`.
 */
export default function LayoutFlujo({ children }: LayoutProps<"/">) {
  return (
    <AppShell flujo>
      <BloqueoClave />
      {children}
    </AppShell>
  );
}
