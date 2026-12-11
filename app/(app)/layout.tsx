import { AppShell } from "@/components/layout/AppShell";

/**
 * Layout de la app. En la Fase 1 se suman las guardas de sesión, clave y rol (§7).
 */
export default function LayoutApp({ children }: LayoutProps<"/">) {
  return <AppShell>{children}</AppShell>;
}
