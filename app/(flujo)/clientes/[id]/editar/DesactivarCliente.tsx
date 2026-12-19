"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserX } from "lucide-react";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { mensajeDeError } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";

/**
 * Desactivar un cliente: deja de aparecer en las listas, el mapa y el recorrido; su cuenta corriente,
 * remitos e historial quedan. Con tubos todavía en el cliente no se puede (primero se retiran).
 */
export function DesactivarCliente({ id, nombre, tubos }: { id: string; nombre: string; tubos: number }) {
  const router = useRouter();
  const { mostrar } = useToast();
  const [confirmar, setConfirmar] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function desactivar() {
    setProcesando(true);
    setError(null);
    try {
      const { error: e } = await supabaseNavegador().from("clientes").update({ activo: false }).eq("id", id);
      if (e) throw e;
      mostrar(`Listo: ${nombre} desactivado`);
      router.replace("/clientes");
      router.refresh();
    } catch (e) {
      setError(mensajeDeError(e));
      setConfirmar(false);
    } finally {
      setProcesando(false);
    }
  }

  return (
    <section aria-labelledby="titulo-desactivar" className="mt-4 flex flex-col gap-3 border-t-[1.5px] border-divisor pt-5">
      <h2 id="titulo-desactivar" className="text-h2">
        Desactivar cliente
      </h2>
      {tubos > 0 ? (
        <AlertRow tono="alerta" titulo={tubos === 1 ? "Tiene 1 tubo tuyo." : `Tiene ${tubos} tubos tuyos.`} bajada="Retiralos antes de desactivarlo." />
      ) : (
        <>
          <p className="text-cuerpo text-tinta-media">Deja de aparecer en las listas, el mapa y el recorrido. Su cuenta corriente y sus remitos quedan guardados.</p>
          <Button variante="outline" tamanio="M" icono={<UserX aria-hidden />} className="self-start text-peligro-texto" onClick={() => setConfirmar(true)}>
            Desactivar cliente
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className="text-cuerpo font-bold text-peligro-texto">
          {error}
        </p>
      )}
      <ConfirmDialog
        abierto={confirmar}
        titulo={`¿Desactivás a ${nombre}?`}
        mensaje="Deja de aparecer en las listas. Su historial queda guardado."
        textoConfirmar="Desactivar"
        procesando={procesando}
        onCancelar={() => setConfirmar(false)}
        onConfirmar={() => void desactivar()}
      />
    </section>
  );
}
