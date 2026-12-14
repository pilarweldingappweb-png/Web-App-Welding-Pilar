"use client";

import { useState } from "react";
import { Trash2, Truck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { mensajeDeError } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { useRefrescar } from "@/lib/use-refrescar";

/** Borrar una tanda que se armó y quedó sin tubos (QA 13/12: quedaban "A prueba hidráulica" con 0 tubos). */
export function BorrarTanda({ id, titulo }: { id: string; titulo: string }) {
  const { refrescar, refrescando } = useRefrescar();
  const { mostrar } = useToast();
  const [confirmar, setConfirmar] = useState(false);
  const [procesando, setProcesando] = useState(false);

  async function borrar() {
    setProcesando(true);
    try {
      const { error } = await supabaseNavegador().rpc("borrar_tanda_vacia", { p_id: id });
      if (error) throw error;
      mostrar("Listo: tanda borrada");
      refrescar();
    } catch (e) {
      mostrar(mensajeDeError(e));
    } finally {
      setProcesando(false);
      setConfirmar(false);
    }
  }

  return (
    <>
      <Button variante="outline" tamanio="M" icono={<Trash2 aria-hidden />} className="text-peligro-texto" procesando={refrescando} onClick={() => setConfirmar(true)}>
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

/** "Salió la tanda": la que se estaba armando pasa a afuera, con la fecha de salida (hoy, salvo que digas otra). */
export function TandaSalio({ id, hoy }: { id: string; hoy: string }) {
  const { refrescar, refrescando } = useRefrescar();
  const { mostrar } = useToast();
  const [abierto, setAbierto] = useState(false);
  const [fecha, setFecha] = useState(hoy);
  const [procesando, setProcesando] = useState(false);

  async function salio() {
    setProcesando(true);
    try {
      const { error } = await supabaseNavegador().rpc("tanda_salio", { p_id: id, p_fecha: fecha || hoy });
      if (error) throw error;
      mostrar("Listo: la tanda está afuera");
      setAbierto(false);
      refrescar();
    } catch (e) {
      mostrar(mensajeDeError(e));
    } finally {
      setProcesando(false);
    }
  }

  return (
    <>
      <Button variante="dark" tamanio="M" icono={<Truck aria-hidden />} procesando={refrescando} onClick={() => setAbierto(true)}>
        Salió la tanda
      </Button>
      <ConfirmDialog
        abierto={abierto}
        titulo="¿Salió la tanda?"
        mensaje="Desde que sale no se le suman tubos. Cuando vuelva, tocá «Llegó»."
        textoConfirmar="Salió"
        procesando={procesando}
        onCancelar={() => setAbierto(false)}
        onConfirmar={() => void salio()}
      >
        <Campo etiqueta="¿Qué día salió?" type="date" max={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} />
      </ConfirmDialog>
    </>
  );
}
