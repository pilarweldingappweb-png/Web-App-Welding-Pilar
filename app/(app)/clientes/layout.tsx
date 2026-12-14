import { Suspense } from "react";
import { leerClientes } from "./datos";
import { ListaLateral } from "./ListaLateral";

async function Lateral() {
  const datos = await leerClientes();
  if (!datos?.esDuenio) return null;
  return (
    <aside aria-label="Lista de clientes" className="hidden compu:sticky compu:top-6 compu:flex compu:max-h-[calc(100dvh-3rem)] compu:w-80 compu:shrink-0 compu:flex-col compu:gap-3">
      <ListaLateral clientes={datos.filas} />
    </aside>
  );
}

/**
 * Clientes en la compu (prueba 9.4): la lista queda fija a la izquierda y el detalle cambia a la derecha
 * sin recargar la página. En el celu, la lista y la ficha son pantallas separadas.
 */
export default function LayoutClientes({ children }: LayoutProps<"/clientes">) {
  return (
    <div className="flex min-w-0 flex-col gap-4 compu:flex-row compu:items-start compu:gap-8">
      <Suspense fallback={null}>
        <Lateral />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col gap-4 compu:gap-6">{children}</div>
    </div>
  );
}
