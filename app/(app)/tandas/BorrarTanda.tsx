"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { mensajeDeError } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";

/** Borrar una tanda que se armó y quedó sin tubos (QA 13/12: quedaban "A prueba hidráulica" con 0 tubos). */
export function BorrarTanda({ id, titulo }: { id: string; titulo: string }) {
  const router = useRouter();
  const { mostrar } = useToast();
  const [confirmar, setConfirmar] = useState(false);
  const [procesando, setProcesando] = useState(false);

  async function borrar() {
    setProcesando(true);
    try {
      const { error } = await supabaseNavegador().rpc("borrar_tanda_vacia", { p_id: id });
      if (error) throw error;
      mostrar("Listo: tanda borrada");
      router.refresh();
    } catch (e) {
      mostrar(mensajeDeError(e));
    } finally {
      setProcesando(false);
      setConfirmar(false);
    }
  }

  return (
    <>
      <Button variante="outline" tamanio="M" icono={<Trash2 aria-hidden />} className="text-peligro-texto" onClick={() => setConfirmar(true)}>
        Borrar tanda
      </Button>
      <ConfirmDialog
        abierto={confirmar}
        titulo={`¿Borrás la tanda ${titulo.toLowerCase()}?`}
        mensaje="No tiene tubos. Si después mandás alguno, se arma una nueva sola."
        textoConfirmar="Borrar"
        procesando={procesando}
        onCancelar={() => setConfirmar(false)}
        onConfirmar={() => void borrar()}
      />
    </>
  );
}
