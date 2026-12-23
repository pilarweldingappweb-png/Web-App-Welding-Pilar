"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { mensajeDeError } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { useRefrescar } from "@/lib/use-refrescar";

type Props = { tubo: { id: string; codigo: string }; visita: string; accion: "entrega" | "retiro"; cliente: string };

/** Deshacer la última entrega o retiro mientras la visita no esté firmada: el tubo vuelve a como estaba (23/12). */
export function DeshacerMovimiento({ tubo, visita, accion, cliente }: Props) {
  const { refrescar, refrescando } = useRefrescar();
  const { mostrar } = useToast();
  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function deshacer() {
    setAbierto(false);
    setGuardando(true);
    setError(null);
    try {
      const { error: e } = await supabaseNavegador().rpc("quitar_de_visita", { p_visita: visita, p_tubo: tubo.id });
      if (e) throw e;
      mostrar(`Listo: el ${tubo.codigo} volvió a como estaba`);
      refrescar();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <>
      <Button variante="outline" tamanio="M" icono={<RotateCcw aria-hidden />} procesando={guardando || refrescando} onClick={() => setAbierto(true)}>
        Deshacer
      </Button>
      {error && (
        <p role="alert" className="text-cuerpo font-bold text-peligro-texto">
          {error}
        </p>
      )}
      <ConfirmDialog
        abierto={abierto}
        titulo={accion === "entrega" ? "¿Deshacés esta entrega?" : "¿Deshacés este retiro?"}
        mensaje={accion === "entrega" ? `El ${tubo.codigo} deja de figurar en ${cliente} y vuelve a como estaba.` : `El ${tubo.codigo} vuelve a figurar en ${cliente}.`}
        textoConfirmar="Sí, deshacer"
        onCancelar={() => setAbierto(false)}
        onConfirmar={() => void deshacer()}
      />
    </>
  );
}
