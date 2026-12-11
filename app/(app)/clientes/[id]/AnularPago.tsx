"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LinkTextButton } from "@/components/ui/LinkText";
import { useToast } from "@/components/ui/Toast";
import { formatearDinero } from "@/lib/dinero";
import { mensajeDeError } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";

/** Borrar un pago (solo dueño, con motivo; prueba 6.10): las facturas se recalculan. */
export function AnularPago({ pagoId, importe }: { pagoId: string; importe: number }) {
  const router = useRouter();
  const { mostrar } = useToast();
  const [abierto, setAbierto] = useState(false);
  const [procesando, setProcesando] = useState(false);

  async function anular(motivo: string) {
    setProcesando(true);
    try {
      const { error } = await supabaseNavegador().rpc("anular_pago", { p_pago: pagoId, p_motivo: motivo });
      if (error) throw error;
      setAbierto(false);
      mostrar("Listo: pago borrado y facturas recalculadas");
      router.refresh();
    } catch (e) {
      mostrar(mensajeDeError(e));
    } finally {
      setProcesando(false);
    }
  }

  return (
    <>
      <LinkTextButton onClick={() => setAbierto(true)}>Borrar pago</LinkTextButton>
      <ConfirmDialog
        abierto={abierto}
        titulo={`¿Borrás el pago de ${formatearDinero(importe)}?`}
        mensaje="Las facturas vuelven a quedar como antes de este pago. Queda guardado quién lo borró y por qué."
        textoConfirmar="Borrar pago"
        pedirMotivo
        procesando={procesando}
        onCancelar={() => setAbierto(false)}
        onConfirmar={(m) => void anular(m)}
      />
    </>
  );
}
