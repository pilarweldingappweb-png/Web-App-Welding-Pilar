import type { ReactNode } from "react";
import { BackLink } from "./LinkText";
import { cn } from "@/lib/cn";

/**
 * Encabezado de pantalla (Taller claro): "Volver" (48 px) a la izquierda y, si existe, una acción secundaria
 * en texto subrayado a la derecha ("Editar"); debajo el título de 28 px.
 */
export function ScreenHeader({
  volver,
  accion,
  titulo,
  bajada,
  className,
}: {
  volver?: { href: string; texto?: string };
  accion?: ReactNode;
  titulo?: ReactNode;
  bajada?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {(volver || accion) && (
        <div className="flex min-h-12 items-center justify-between gap-3">
          {volver ? <BackLink href={volver.href} texto={volver.texto} /> : <span />}
          {accion}
        </div>
      )}
      {titulo && <h1 className="text-display compu:text-h1-compu">{titulo}</h1>}
      {bajada && <div className="text-cuerpo text-tinta-suave">{bajada}</div>}
    </div>
  );
}
