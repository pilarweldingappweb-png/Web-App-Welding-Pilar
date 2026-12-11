import { sesionActual } from "@/lib/supabase/servidor";
import { MenuCuenta } from "./MenuCuenta";

/** Lee la sesión (dato de cada pedido: va dentro de `<Suspense>`) y muestra el menú de la cuenta. */
export async function MenuSesion({ claro = false }: { claro?: boolean }) {
  const sesion = await sesionActual();
  if (!sesion) return null;
  const primerNombre = sesion.nombre.trim().split(/\s+/)[0] ?? sesion.nombre;
  return <MenuCuenta nombre={primerNombre} esDuenio={sesion.rol === "duenio"} claro={claro} />;
}
