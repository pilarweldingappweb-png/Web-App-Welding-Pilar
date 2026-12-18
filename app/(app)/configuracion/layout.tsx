import { Suspense, type ReactNode } from "react";
import { MenuConfiguracion } from "./MenuConfiguracion";

/**
 * Configuración (rediseño 18/12). Celu: una lista de secciones y una pantalla por sección.
 * Compu: el menú de secciones a la izquierda y la sección elegida a la derecha.
 */
export default function LayoutConfiguracion({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-4 compu:flex-row compu:items-start compu:gap-10">
      <aside className="hidden compu:sticky compu:top-6 compu:block compu:w-64 compu:shrink-0">
        <Suspense fallback={null}>
          <MenuConfiguracion />
        </Suspense>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col gap-4 compu:max-w-[44rem] compu:gap-6">{children}</div>
    </div>
  );
}
