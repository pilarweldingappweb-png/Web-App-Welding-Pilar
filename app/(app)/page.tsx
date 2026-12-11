import { EncabezadoCelu } from "@/components/layout/EncabezadoCelu";
import { BotonLetraGrande } from "@/components/layout/LetraGrande";
import { EmptyState } from "@/components/ui/EmptyState";
import { LinkText } from "@/components/ui/LinkText";
import { Wrench } from "lucide-react";

/** Inicio provisorio de la Fase 0. El Inicio real (dueño y empleado) se arma en la Fase 6. */
export default function Inicio() {
  return (
    <>
      <div className="compu:hidden">
        <EncabezadoCelu accion={<BotonLetraGrande />} />
      </div>
      <h1 className="text-display compu:text-h1-compu">Welding Pilar</h1>
      <EmptyState
        icono={<Wrench />}
        titulo="La app se está armando"
        bajada="Por ahora podés ver el sistema de diseño con todos los componentes."
        accion={<LinkText href="/dev/ui" tono="accion">Ver los componentes</LinkText>}
      />
    </>
  );
}
