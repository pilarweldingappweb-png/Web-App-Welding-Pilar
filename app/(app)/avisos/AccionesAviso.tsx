"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BellOff, Clock, ShieldCheck } from "lucide-react";
import { useMovimiento } from "@/components/features/movimientos/useMovimiento";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { mensajeDeError } from "@/lib/errores";
import { leerVistos, marcarVistos } from "@/lib/avisos-vistos";
import { supabaseNavegador } from "@/lib/supabase/navegador";

const clase = "inline-flex min-h-12 items-center gap-1.5 text-cuerpo font-bold underline underline-offset-4 disabled:opacity-60";

/**
 * Al entrar a Avisos, lo que se ve queda como visto: el globito del menú vuelve a 0 y cuenta solo lo nuevo.
 * Con un filtro (solo pruebas, solo parados) se suman los de ese filtro a los que ya habías visto.
 */
export function MarcarVistos({ visibles, todas }: { visibles: string[]; todas: string[] }) {
  const clave = `${visibles.join(",")}#${todas.length}`;
  useEffect(() => {
    const vigentes = new Set(todas);
    const antes = [...leerVistos()].filter((c) => vigentes.has(c));
    marcarVistos([...new Set([...visibles, ...antes])]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se recalcula cuando cambia la lista (clave)
  }, [clave]);
  return null;
}

/** "Mandar a prueba": el tubo sale a la tanda de prueba hidráulica abierta (o una nueva) y el aviso se va. */
export function MandarAPrueba({ tuboId, codigo }: { tuboId: string; codigo: string }) {
  const router = useRouter();
  const { mostrar } = useToast();
  const { registrar, procesando } = useMovimiento();
  const [confirmar, setConfirmar] = useState(false);

  async function mandar() {
    const r = await registrar({ tubo: tuboId, tipo: "envio_prueba" }, true);
    setConfirmar(false);
    if (!r.ok) {
      mostrar("mensaje" in r ? r.mensaje : r.detalle);
      return;
    }
    mostrar(`Listo: el ${codigo} salió a prueba hidráulica`);
    router.refresh();
  }

  return (
    <>
      <button type="button" className={clase} onClick={() => setConfirmar(true)}>
        <ShieldCheck aria-hidden className="size-5" />
        Mandar a prueba
      </button>
      <ConfirmDialog
        abierto={confirmar}
        titulo={`¿Mandás el ${codigo} a prueba hidráulica?`}
        mensaje="Se suma a la tanda de prueba que está afuera, o se arma una nueva. La vuelta se registra desde Tandas."
        textoConfirmar="Mandar a prueba"
        procesando={procesando}
        onCancelar={() => setConfirmar(false)}
        onConfirmar={() => void mandar()}
      />
    </>
  );
}

/** Tubo parado: "Posponer 7 días" o "Ya lo sé" (no avisa más mientras siga en ese cliente). */
export function PosponerAviso({ tuboId, codigo }: { tuboId: string; codigo: string }) {
  const router = useRouter();
  const { mostrar } = useToast();
  const [procesando, setProcesando] = useState<"7" | "ya" | null>(null);

  async function posponer(dias: number | null) {
    setProcesando(dias ? "7" : "ya");
    try {
      const { error } = await supabaseNavegador().rpc("posponer_aviso", { p_tubo: tuboId, p_dias: dias ?? undefined });
      if (error) throw error;
      mostrar(dias ? `Listo: el ${codigo} vuelve a avisar en ${dias} días` : `Listo: el ${codigo} no avisa más mientras siga ahí`);
      router.refresh();
    } catch (e) {
      mostrar(mensajeDeError(e));
    } finally {
      setProcesando(null);
    }
  }

  return (
    <>
      <button type="button" className={clase} disabled={procesando !== null} onClick={() => void posponer(7)}>
        <Clock aria-hidden className="size-5" />
        {procesando === "7" ? "Posponiendo…" : "Posponer 7 días"}
      </button>
      <button type="button" className={clase} disabled={procesando !== null} onClick={() => void posponer(null)}>
        <BellOff aria-hidden className="size-5" />
        {procesando === "ya" ? "Guardando…" : "Ya lo sé"}
      </button>
    </>
  );
}
