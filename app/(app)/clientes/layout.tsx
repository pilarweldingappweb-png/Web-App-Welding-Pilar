import { Suspense } from "react";
import { leerClientes } from "./datos";
import { ListaLateral } from "./ListaLateral";

async function Lateral() {
  const datos = await leerClientes();
  if (!datos?.esDuenio) return null;
  return (
    <aside aria-label="Lista de clientes" className="hidden compu:flex compu:w-[26rem] compu:shrink-0 compu:flex-col compu:gap-3">
      <ListaLateral clientes={datos.filas} />
    </aside>
  );
}

/**
 * Clientes en la compu (prueba 9.4): la lista queda fija a la izquierda y el detalle cambia a la derecha
 * sin recargar la página. En el celu, la lista y la ficha son pantallas separadas.
 * Rediseño 18/12: lista de 420 px que crece con la página (sin scroll adentro).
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
