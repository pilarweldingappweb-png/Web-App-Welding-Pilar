import { Suspense } from "react";
import { Wrench } from "lucide-react";
import { EncabezadoCelu } from "@/components/layout/EncabezadoCelu";
import { BotonLetraGrande } from "@/components/layout/LetraGrande";
import { MenuSesion } from "@/components/layout/MenuSesion";
import { EmptyState } from "@/components/ui/EmptyState";

/** Inicio provisorio. El Inicio real (dueño y empleado) se arma en la Fase 6. */
export default function Inicio() {
  return (
    <>
      <div className="compu:hidden">
        <EncabezadoCelu
          accion={
            <div className="flex shrink-0 items-center gap-2">
              <BotonLetraGrande />
              <Suspense fallback={null}>
                <MenuSesion />
              </Suspense>
            </div>
          }
        />
      </div>
      <h1 className="text-display compu:text-h1-compu">Welding Pilar</h1>
      <EmptyState
        icono={<Wrench />}
        titulo="La app se está armando"
        bajada="Pronto vas a poder escanear tubos, entregar y cobrar desde acá."
      />
    </>
  );
}
