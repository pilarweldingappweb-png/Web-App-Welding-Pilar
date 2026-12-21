import { Suspense } from "react";
import { leerClientes } from "./datos";
import { ListaLateral } from "./ListaLateral";

async function Lateral() {
  const datos = await leerClientes();
  if (!datos) return null;
  return (
    <aside aria-label="Lista de clientes" className="hidden compu:sticky compu:top-6 compu:flex compu:max-h-[calc(100dvh-3rem)] compu:w-[26rem] compu:shrink-0 compu:flex-col compu:gap-3 compu:[&>*:not(ul)]:shrink-0">
      <ListaLateral clientes={datos.filas} esDuenio={datos.esDuenio} />
    </aside>
  );
}

/**
 * Clientes en la compu (prueba 9.4): la lista queda fija a la izquierda y el detalle cambia a la derecha
 * sin recargar la página. En el celu, la lista y la ficha son pantallas separadas.
 * Lista de 420 px fija al costado, a la altura de la pantalla, con scroll propio (Ivana 18/12: la página no
 * tiene que bajar sin fin por los clientes; la ficha de la derecha baja sola).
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
