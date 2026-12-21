"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LinkTextButton } from "@/components/ui/LinkText";
import { useToast } from "@/components/ui/Toast";
import { formatearDinero } from "@/lib/dinero";
import { mensajeDeError } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { useRefrescar } from "@/lib/use-refrescar";

/** Borrar una factura mal cargada (solo dueño, con motivo): los pagos del cliente se vuelven a repartir. */
export function BorrarFactura({ facturaId, numero, importe }: { facturaId: string; numero: string; importe: number }) {
  const { refrescar, refrescando } = useRefrescar();
  const { mostrar } = useToast();
  const [abierto, setAbierto] = useState(false);
  const [procesando, setProcesando] = useState(false);

  async function borrar(motivo: string) {
    setProcesando(true);
    try {
      const { error } = await supabaseNavegador().rpc("borrar_factura", { p_factura: facturaId, p_motivo: motivo });
      if (error) throw error;
      setAbierto(false);
      mostrar("Listo: factura borrada y saldo recalculado");
      refrescar();
    } catch (e) {
      mostrar(mensajeDeError(e));
    } finally {
      setProcesando(false);
    }
  }

  const nombre = /\d/.test(numero) ? `la factura N° ${numero}` : `"${numero}"`;

  return (
    <>
      <LinkTextButton disabled={refrescando} aria-busy={refrescando || undefined} onClick={() => setAbierto(true)}>
        {refrescando ? "Borrando…" : "Borrar factura"}
      </LinkTextButton>
      <ConfirmDialog
        abierto={abierto}
        titulo={`¿Borrás ${nombre} de ${formatearDinero(importe)}?`}
        mensaje="Sale de la cuenta del cliente y los pagos se vuelven a repartir entre las otras facturas. Queda guardado quién la borró y por qué."
        textoConfirmar="Borrar factura"
        pedirMotivo
        procesando={procesando}
        onCancelar={() => setAbierto(false)}
        onConfirmar={(m) => void borrar(m)}
      />
    </>
  );
}
