"use client";

import { useState } from "react";
import { AlertRow } from "@/components/ui/AlertRow";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, claseOpcion } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { LinkTextButton } from "@/components/ui/LinkText";
import { useToast } from "@/components/ui/Toast";
import { mensajeDeError } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { useRefrescar } from "@/lib/use-refrescar";

type Props = { cliente: { id: string; paga: boolean; propio: number | null }; texto: string };

/**
 * Línea de condiciones con "Cambiar" (§9.11, prueba 5.3). El cambio vale desde hoy:
 * lo registra `clientes_alquiler_hist` y los meses ya cumplidos no cambian.
 */
export function CondicionesAlquiler({ cliente, texto }: Props) {
  const { refrescar, refrescando } = useRefrescar();
  const { mostrar } = useToast();
  const [abierto, setAbierto] = useState(false);
  const [paga, setPaga] = useState(cliente.paga);
  const [propio, setPropio] = useState(cliente.propio != null ? String(cliente.propio) : "");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    setError(null);
    const limpio = propio.replace(/[.$\s]/g, "").replace(",", ".");
    const monto = limpio === "" ? null : Number(limpio);
    if (monto !== null && (!Number.isFinite(monto) || monto <= 0)) {
      setError("Poné un precio mayor a cero, o dejalo vacío para usar el general.");
      return;
    }
    setGuardando(true);
    try {
      const { error: e } = await supabaseNavegador()
        .from("clientes")
        .update({ paga_alquiler: paga, alquiler_mes_propio: paga ? monto : null })
        .eq("id", cliente.id);
      if (e) throw e;
      setAbierto(false);
      mostrar(paga ? "Listo: desde hoy paga alquiler" : "Listo: desde hoy no paga alquiler");
      refrescar();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div>
      {/* "Cambiar" en el mismo renglón que la condición: en el celu quedaba suelto abajo (auditoría UX 20/12). */}
      <p className="text-cuerpo">
        <span aria-live="polite">{refrescando ? "Actualizando…" : texto}</span>
        {" · "}
        <LinkTextButton disabled={refrescando} onClick={() => setAbierto(true)} className="min-h-11 align-middle">
          Cambiar
        </LinkTextButton>
      </p>
      <BottomSheet abierto={abierto} onCerrar={() => setAbierto(false)} titulo="¿Paga alquiler?">
        <div className="flex flex-col gap-4">
          {error && (
            <div role="alert">
              <AlertRow tono="peligro" titulo={error} />
            </div>
          )}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-2.5">
            {([false, true] as const).map((v) => (
              <button
                key={String(v)}
                type="button"
                aria-pressed={paga === v}
                onClick={() => setPaga(v)}
                className={claseOpcion(paga === v)}
              >
                {v ? "Sí, paga alquiler" : "No, solo acarreo"}
              </button>
            ))}
          </div>
          {paga && (
            <Campo
              etiqueta="Precio propio por mes (opcional)"
              inputMode="numeric"
              placeholder="Vacío: el precio general"
              value={propio}
              onChange={(e) => setPropio(e.target.value)}
              ayuda="Solo si a este cliente le cobrás distinto."
            />
          )}
          <p className="text-secundario text-tinta-media">Vale desde hoy. Lo que ya se cumplió no cambia.</p>
          <Button tamanio="L" ancho procesando={guardando} onClick={guardar}>
            Guardar
          </Button>
        </div>
      </BottomSheet>
    </div>
  );
}
