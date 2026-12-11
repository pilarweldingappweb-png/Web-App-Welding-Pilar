import type { Metadata } from "next";
import { Users } from "lucide-react";
import { ListGroup, ListRow } from "@/components/ui/ListRow";

export const metadata: Metadata = { title: "Configuración" };

/** Configuración del dueño (§9.19). Negocio, precios, alquiler y avisos se suman en la Fase 7. */
export default function PaginaConfiguracion() {
  return (
    <>
      <h1 className="text-display compu:text-h1-compu">Configuración</h1>
      <ListGroup>
        <ListRow
          href="/configuracion/usuarios"
          icono={<Users />}
          iconoTono="info"
          titulo="Usuarios"
          bajada="Crear al empleado, cambiarle la contraseña o desactivarlo"
        />
      </ListGroup>
    </>
  );
}
