"use client";

import { useEffect, useState } from "react";
import { BellOff, Clock, Ellipsis, ShieldCheck } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { useMovimiento } from "@/components/features/movimientos/useMovimiento";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { mensajeDeError } from "@/lib/errores";
import { EVENTO_AVISOS_VISTOS, guardarCopia, leerVistos } from "@/lib/avisos-vistos";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { useRefrescar } from "@/lib/use-refrescar";

// Igual que las acciones de la página (pastillas, rediseño 15/12).
const clase =
  "inline-flex min-h-12 items-center gap-1.5 rounded-full border border-borde-campo bg-tarjeta px-4 text-boton-s font-semibold text-marca-oscuro shadow-tarjeta hover:bg-hover disabled:opacity-60 [&_svg]:size-5";

/**
 * Al entrar a Avisos, lo que se ve queda como visto en la base (por usuario): el globito del menú vuelve a 0
 * y cuenta solo lo nuevo, en este celu y en cualquier otro. Con un filtro (solo pruebas, solo parados) se
 * marcan solo los de ese filtro.
 */
export function MarcarVistos({ visibles, todas }: { visibles: string[]; todas: string[] }) {
  const clave = `${visibles.join(",")}#${todas.length}`;
  useEffect(() => {
    // Copia de este celu primero (el globito cambia al instante), después la base.
    const vigentes = new Set(todas);
    guardarCopia(new Set([...visibles, ...[...leerVistos()].filter((c) => vigentes.has(c))]));
    if (visibles.length) {
      void supabaseNavegador()
        .rpc("marcar_avisos_vistos", { p_claves: visibles })
        .then(() => window.dispatchEvent(new Event(EVENTO_AVISOS_VISTOS)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se recalcula cuando cambia la lista (clave)
  }, [clave]);
  return null;
}

type TandaArmando = { id: string; destino: string | null; tubos: number; creada: string };

/**
 * "Mandar a prueba": el tubo se suma a una tanda de prueba que se está armando (nunca a una que ya salió).
 * Si no hay, se arma una nueva; si hay varias, se elige a cuál. El aviso se va.
 */
export function MandarAPrueba({ tuboId, codigo }: { tuboId: string; codigo: string }) {
  const { refrescar, refrescando } = useRefrescar();
  const { mostrar } = useToast();
  const { registrar, procesando } = useMovimiento();
  const [confirmar, setConfirmar] = useState(false);
  const [tandas, setTandas] = useState<TandaArmando[] | null>(null);
  const [elegida, setElegida] = useState<string | null>(null);

  async function abrir() {
    setConfirmar(true);
    setTandas(null);
    const { data } = await supabaseNavegador()
      .from("tandas")
      .select("id, destino, created_at, tanda_items(count)")
      .eq("tipo", "prueba")
      .eq("estado", "armando")
      .order("created_at", { ascending: false });
    const lista = (data ?? []).map((t) => ({ id: t.id, destino: t.destino, tubos: t.tanda_items[0]?.count ?? 0, creada: t.created_at }));
    setTandas(lista);
    setElegida(lista[0]?.id ?? null);
  }

  async function mandar() {
    const r = await registrar({ tubo: tuboId, tipo: "envio_prueba", tanda: elegida ?? undefined }, true);
    setConfirmar(false);
    if (!r.ok) {
      mostrar("mensaje" in r ? r.mensaje : r.detalle);
      return;
    }
    mostrar(`Listo: el ${codigo} quedó en la tanda a prueba hidráulica`);
    refrescar();
  }

  const nombreTanda = (t: TandaArmando) =>
    `${t.destino ? `A ${t.destino}` : "Tanda"} armada el ${t.creada.slice(8, 10)}/${t.creada.slice(5, 7)} · ${t.tubos === 1 ? "1 tubo" : `${t.tubos} tubos`}`;
  const mensaje =
    tandas === null
      ? "Buscando la tanda que estás armando…"
      : tandas.length === 0
        ? "Se arma una tanda nueva a prueba hidráulica. Cuando la lleves, tocá «Salió la tanda» en Tandas."
        : tandas.length === 1
          ? `Se suma a la tanda que estás armando (${tandas[0]!.tubos === 1 ? "1 tubo" : `${tandas[0]!.tubos} tubos`}). Cuando la lleves, tocá «Salió la tanda» en Tandas.`
          : "Estás armando más de una tanda a prueba. ¿A cuál lo sumás?";

  return (
    <>
      <button type="button" className={clase} disabled={refrescando} aria-busy={refrescando || undefined} onClick={() => void abrir()}>
        <ShieldCheck aria-hidden className="size-5" />
        {refrescando ? "Mandando…" : "Mandar a prueba"}
      </button>
      <ConfirmDialog
        abierto={confirmar}
        titulo={`¿Mandás el ${codigo} a prueba hidráulica?`}
        mensaje={mensaje}
        textoConfirmar="Mandar a prueba"
        procesando={procesando || tandas === null}
        onCancelar={() => setConfirmar(false)}
        onConfirmar={() => void mandar()}
      >
        {tandas && tandas.length > 1 && (
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">Tanda</legend>
            {tandas.map((t) => (
              <label key={t.id} className="flex min-h-12 items-center gap-3 rounded-boton-s border border-borde shadow-tarjeta px-3 has-[:checked]:border-tinta">
                <input type="radio" name="tanda" className="size-5" checked={elegida === t.id} onChange={() => setElegida(t.id)} />
                <span className="text-cuerpo">{nombreTanda(t)}</span>
              </label>
            ))}
          </fieldset>
        )}
      </ConfirmDialog>
    </>
  );
}

/** Tubo parado: "Posponer 7 días" o "Ya lo sé" (no avisa más mientras siga en ese cliente). */
export function PosponerAviso({ tuboId, codigo }: { tuboId: string; codigo: string }) {
  const { refrescar, refrescando } = useRefrescar();
  const { mostrar } = useToast();
  const [procesando, setProcesando] = useState<"7" | "ya" | null>(null);
  const [hecho, setHecho] = useState<"7" | "ya" | null>(null);
  const [mas, setMas] = useState(false);
  const ocupado = procesando ?? (refrescando ? hecho : null);

  async function posponer(dias: number | null) {
    setProcesando(dias ? "7" : "ya");
    try {
      const { error } = await supabaseNavegador().rpc("posponer_aviso", { p_tubo: tuboId, p_dias: dias ?? undefined });
      if (error) throw error;
      setHecho(dias ? "7" : "ya");
      setMas(false);
      mostrar(dias ? `Listo: el ${codigo} vuelve a avisar en ${dias} días` : `Listo: el ${codigo} no avisa más mientras siga ahí`);
      refrescar();
    } catch (e) {
      mostrar(mensajeDeError(e));
    } finally {
      setProcesando(null);
    }
  }

  return (
    <>
      {/* Benchmarking UX 3.2: lo que no es el próximo paso va en "Más", para que quede una acción principal. */}
      <button type="button" className={clase} aria-haspopup="dialog" aria-label={`Más opciones del ${codigo}`} onClick={() => setMas(true)}>
        <Ellipsis aria-hidden className="size-5" />
        Más
      </button>
      <BottomSheet abierto={mas} onCerrar={() => setMas(false)} titulo={`Aviso del ${codigo}`}>
        <div className="flex flex-col gap-3">
          <Button variante="outline" tamanio="M" ancho icono={<Clock aria-hidden />} procesando={ocupado === "7"} disabled={ocupado !== null} onClick={() => void posponer(7)}>
            Posponer 7 días
          </Button>
          <Button variante="outline" tamanio="M" ancho icono={<BellOff aria-hidden />} procesando={ocupado === "ya"} disabled={ocupado !== null} onClick={() => void posponer(null)}>
            Ya lo sé
          </Button>
          <p className="text-secundario text-tinta-media">«Ya lo sé»: no avisa más mientras el tubo siga en ese cliente.</p>
        </div>
      </BottomSheet>
    </>
  );
}
