import { sesionActual } from "@/lib/supabase/servidor";
import { MenuCuenta } from "./MenuCuenta";
import { MenuCuentaDesplegable } from "./MenuCuentaDesplegable";

/**
 * Lee la sesión (dato de cada pedido: va dentro de `<Suspense>`) y muestra el menú de la cuenta.
 * `desplegable`: el de la barra de la compu (avatar con iniciales); si no, el del celu (hoja de abajo).
 */
export async function MenuSesion({ claro = false, desplegable = false }: { claro?: boolean; desplegable?: boolean }) {
  const sesion = await sesionActual();
  if (!sesion) return null;
  const partes = sesion.nombre.trim().split(/\s+/);
  const primerNombre = partes[0] ?? sesion.nombre;
  if (desplegable) {
    const iniciales = ((partes[0]?.[0] ?? "") + (partes.length > 1 ? (partes.at(-1)?.[0] ?? "") : "")).toUpperCase() || "?";
    return <MenuCuentaDesplegable nombre={primerNombre} iniciales={iniciales} esDuenio={sesion.rol === "duenio"} />;
  }
  return <MenuCuenta nombre={primerNombre} esDuenio={sesion.rol === "duenio"} claro={claro} />;
}
