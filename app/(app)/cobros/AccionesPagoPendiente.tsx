"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { mensajeDeError } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";

/** Confirmar o rechazar (con motivo) un pago que cargó el empleado (§8.3). */
export function AccionesPagoPendiente({ pagoId }: { pagoId: string }) {
  const router = useRouter();
  const { mostrar } = useToast();
  const [procesando, setProcesando] = useState<"confirmar" | "rechazar" | null>(null);
  const [rechazar, setRechazar] = useState(false);

  async function ejecutar(accion: "confirmar" | "rechazar", motivo?: string) {
    setProcesando(accion);
    try {
      const { error } =
        accion === "confirmar"
          ? await supabaseNavegador().rpc("confirmar_pago", { p_pago: pagoId })
          : await supabaseNavegador().rpc("rechazar_pago", { p_pago: pagoId, p_motivo: motivo ?? "" });
      if (error) throw error;
      setRechazar(false);
      mostrar(accion === "confirmar" ? "Listo: pago confirmado" : "Listo: pago rechazado");
      router.refresh();
    } catch (e) {
      mostrar(mensajeDeError(e));
    } finally {
      setProcesando(null);
    }
  }

  return (
    <div className="flex flex-wrap gap-3">
      <Button variante="dark" tamanio="M" icono={<Check aria-hidden />} procesando={procesando === "confirmar"} disabled={procesando !== null} onClick={() => void ejecutar("confirmar")}>
        Confirmar
      </Button>
      <Button variante="outline" tamanio="M" icono={<X aria-hidden />} disabled={procesando !== null} onClick={() => setRechazar(true)}>
        Rechazar
      </Button>
      <ConfirmDialog
        abierto={rechazar}
        titulo="¿Rechazás el pago?"
        mensaje="No cuenta en la cuenta del cliente. Escribí por qué (por ejemplo, no llegó la transferencia)."
        textoConfirmar="Rechazar pago"
        pedirMotivo
        procesando={procesando === "rechazar"}
        onCancelar={() => setRechazar(false)}
        onConfirmar={(m) => void ejecutar("rechazar", m)}
      />
    </div>
  );
}
