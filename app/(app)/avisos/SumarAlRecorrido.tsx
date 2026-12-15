"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Route } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { mensajeDeError } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";

/** "Sumar al recorrido" (prueba 8.10): agrega el cliente como parada de hoy. */
export function SumarAlRecorrido({
  clienteId,
  pedidoId,
  texto = "Sumar al recorrido",
  yaEsta = false,
}: {
  clienteId: string;
  pedidoId?: string;
  texto?: string;
  /** El cliente ya tiene parada hoy: se muestra "En el recorrido de hoy" también después de recargar. */
  yaEsta?: boolean;
}) {
  const router = useRouter();
  const { mostrar } = useToast();
  const [sumado, setListo] = useState(false);
  const listo = sumado || yaEsta;
  const [procesando, setProcesando] = useState(false);

  async function sumar() {
    setProcesando(true);
    try {
      const { error } = await supabaseNavegador().rpc("sumar_parada", { p_cliente: clienteId, p_pedido: pedidoId });
      if (error) throw error;
      setListo(true);
      mostrar("Listo: sumado al recorrido de hoy");
      router.refresh();
    } catch (e) {
      mostrar(mensajeDeError(e));
    } finally {
      setProcesando(false);
    }
  }

  if (listo) return <span className="inline-flex min-h-12 items-center text-cuerpo font-bold text-ok-texto">En el recorrido de hoy</span>;
  return (
    <button
      type="button"
      onClick={() => void sumar()}
      disabled={procesando}
      className="inline-flex min-h-12 items-center gap-1.5 rounded-full border border-borde-campo bg-tarjeta px-4 text-boton-s font-semibold text-marca-oscuro shadow-tarjeta hover:bg-hover disabled:opacity-60"
    >
      <Route aria-hidden className="size-5" />
      {procesando ? "Sumando…" : texto}
    </button>
  );
}
