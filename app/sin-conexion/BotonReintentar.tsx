"use client";

import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function BotonReintentar() {
  return (
    <Button tamanio="L" ancho icono={<RefreshCw aria-hidden />} onClick={() => window.location.reload()}>
      Reintentar
    </Button>
  );
}
