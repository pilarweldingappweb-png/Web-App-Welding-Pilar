import type { Metadata } from "next";
import { FormRestablecer } from "./FormRestablecer";

export const metadata: Metadata = { title: "Contraseña nueva" };

export default function PaginaRestablecer() {
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-display">Contraseña nueva</h1>
        <p className="text-cuerpo text-sobre-oscuro-suave">Elegí una contraseña de 6 letras o números como mínimo.</p>
      </div>
      <FormRestablecer />
    </>
  );
}
