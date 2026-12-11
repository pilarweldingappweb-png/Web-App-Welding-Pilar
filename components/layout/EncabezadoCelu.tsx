import Image from "next/image";
import type { ReactNode } from "react";

/**
 * Encabezado del celu: isotipo de 32 px + "Welding Pilar" en texto (§5.0), y una acción a la derecha
 * (en el Inicio, el botón "Aa").
 */
export function EncabezadoCelu({ accion }: { accion?: ReactNode }) {
  return (
    <header className="flex min-h-14 items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <Image
          src="/marca/isotipo-welding-pilar.png"
          alt=""
          width={157}
          height={156}
          priority
          className="size-8 shrink-0"
        />
        <span className="truncate text-cuerpo-l font-extrabold tracking-titulo">Welding Pilar</span>
      </div>
      {accion}
    </header>
  );
}
