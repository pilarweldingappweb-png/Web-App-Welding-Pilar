"use client";

import { useRef, useState } from "react";
import { Check, Trash2 } from "lucide-react";
import { ActionBar } from "@/components/ui/ActionBar";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LinkTextButton } from "@/components/ui/LinkText";
import { Paginador, usePaginas } from "@/components/ui/Paginador";
import { EstadoLinea } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { codigoDeError, mensajeDeError } from "@/lib/errores";
import { estadoVisible } from "@/lib/estados";
import { MOTIVO_VACIO } from "@/lib/hoja-de-vida";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { useRefrescar } from "@/lib/use-refrescar";
import type { FilaTubo } from "./ListaTubos";

type Props = {
  /** Los que se ven con el filtro y la búsqueda. */
  visibles: FilaTubo[];
  /** Todos los activos: lo elegido se mantiene al cambiar de filtro o de página. */
  tubos: FilaTubo[];
  hoy: string;
  clave: string;
  onSalir: () => void;
};

/** Elegir varios tubos y darlos de baja juntos (pedido de Ivana, 23/12). Solo dueño, como la baja de a uno. */
export function SeleccionTubos({ visibles, tubos, hoy, clave, onSalir }: Props) {
  const { refrescar, refrescando } = useRefrescar();
  const { mostrar } = useToast();
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set());
  const [confirmando, setConfirmando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Una clave por tubo: si se corta la señal y se reintenta, no se registra dos veces.
  const claves = useRef(new Map<string, string>());
  const paginas = usePaginas(visibles, 10, clave);
  const elegidos = tubos.filter((t) => ids.has(t.id));
  const enClientes = elegidos.filter((t) => t.estado === "cliente").length;
  const todosElegidos = visibles.length > 0 && visibles.every((t) => ids.has(t.id));
  const ocupado = guardando || refrescando;

  function alternar(id: string) {
    setIds((x) => {
      const n = new Set(x);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  }

  function alternarTodos() {
    setIds((x) => {
      const n = new Set(x);
      for (const t of visibles) {
        if (todosElegidos) n.delete(t.id);
        else n.add(t.id);
      }
      return n;
    });
  }

  async function darDeBaja(motivo: string) {
    setConfirmando(false);
    setGuardando(true);
    setError(null);
    const listos = new Set<string>();
    const fallas: string[] = [];
    // De a uno: si algo falla, se sabe cuáles quedaron y siguen elegidos para reintentar.
    for (const t of elegidos) {
      const idempotencia = claves.current.get(t.id) ?? crypto.randomUUID();
      claves.current.set(t.id, idempotencia);
      try {
        const { error: e } = await supabaseNavegador().rpc("registrar_movimiento", {
          p_tubo: t.id,
          p_tipo: "baja",
          p_notas: motivo || MOTIVO_VACIO,
          p_idempotency: idempotencia,
          p_confirmado: true,
        });
        if (e) throw e;
        listos.add(t.id);
      } catch (e) {
        const codigo = codigoDeError(e);
        fallas.push(codigo === "sin_conexion" ? "Se cortó la conexión: siguen elegidos, probá de nuevo." : mensajeDeError(e));
        // Sin señal fallarían todos: se corta acá.
        if (codigo === "sin_conexion" || codigo === "desconocido") break;
      }
    }
    setGuardando(false);
    const faltan = elegidos.length - listos.size;
    if (listos.size > 0) refrescar();
    if (faltan === 0) {
      mostrar(listos.size === 1 ? "Listo: 1 tubo dado de baja" : `Listo: ${listos.size} tubos dados de baja`);
      onSalir();
      return;
    }
    setIds(new Set(elegidos.filter((t) => !listos.has(t.id)).map((t) => t.id)));
    setError(`${listos.size > 0 ? `Se dieron de baja ${listos.size} y ` : ""}${faltan === 1 ? "falta 1" : `faltan ${faltan}`}. ${fallas[0] ?? ""}`.trim());
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <p className="text-cuerpo font-bold" role="status">
          {elegidos.length === 0 ? "Tocá los tubos que querés dar de baja" : elegidos.length === 1 ? "1 tubo elegido" : `${elegidos.length} tubos elegidos`}
        </p>
        {visibles.length > 0 && (
          <LinkTextButton onClick={alternarTodos} disabled={ocupado}>
            {todosElegidos ? "No elegir ninguno" : `Elegir los ${visibles.length}`}
          </LinkTextButton>
        )}
      </div>
      {error && (
        <div role="alert">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}
      {visibles.length === 0 ? (
        <p className="text-cuerpo text-tinta-media">No hay tubos con ese filtro.</p>
      ) : (
        <div id="lista-elegir" role="group" aria-label="Elegir tubos" className="scroll-mt-4 divide-y divide-divisor overflow-hidden rounded-tarjeta border border-divisor bg-tarjeta">
          {paginas.visibles.map((t) => {
            const elegido = ids.has(t.id);
            const estado = estadoVisible(t, hoy);
            return (
              <button
                key={t.id}
                type="button"
                role="checkbox"
                aria-checked={elegido}
                disabled={ocupado}
                onClick={() => alternar(t.id)}
                className={cn("flex min-h-16 w-full items-center gap-3.5 px-4 py-3 text-left", elegido ? "bg-seleccion" : "hover:bg-hover")}
              >
                <span
                  aria-hidden
                  className={cn("flex size-8 shrink-0 items-center justify-center rounded-boton-s border-2", elegido ? "border-marca-oscuro bg-marca-oscuro text-blanco" : "border-borde-campo bg-tarjeta")}
                >
                  {elegido && <Check className="size-5" strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="codigo block text-cuerpo-l font-bold">{t.codigo}</span>
                  <span className="block text-secundario text-tinta-media">{`${t.gas}${t.capacidad ? ` · ${t.capacidad}` : ""}`}</span>
                  <EstadoLinea estado={estado.tono} className="mt-0.5">
                    {estado.texto}
                  </EstadoLinea>
                </span>
              </button>
            );
          })}
        </div>
      )}
      <Paginador paginas={paginas} ancla="lista-elegir" nombre="tubos" />
      {/* Más aire abajo: el botón redondo de escanear sobresale del menú y pisaba los botones. */}
      <ActionBar conMenu className="max-compu:pb-10!">
        <div className="flex gap-2.5">
          <Button variante="outline" tamanio="M" className="flex-1" disabled={ocupado} onClick={onSalir}>
            Cancelar
          </Button>
          <Button
            variante="peligro"
            tamanio="M"
            className="flex-[1.4]"
            icono={<Trash2 aria-hidden />}
            procesando={ocupado}
            disabled={elegidos.length === 0}
            onClick={() => setConfirmando(true)}
          >
            {elegidos.length > 0 ? `Dar de baja (${elegidos.length})` : "Dar de baja"}
          </Button>
        </div>
      </ActionBar>
      <ConfirmDialog
        abierto={confirmando}
        titulo={elegidos.length === 1 ? "¿Das de baja 1 tubo?" : `¿Das de baja ${elegidos.length} tubos?`}
        mensaje={`Dejan de contar en tus tubos. No se puede deshacer.${enClientes > 0 ? ` Ojo: ${enClientes === 1 ? "1 figura en un cliente" : `${enClientes} figuran en clientes`}.` : ""}`}
        textoConfirmar="Dar de baja"
        pedirMotivo="opcional"
        onCancelar={() => setConfirmando(false)}
        onConfirmar={(m) => void darDeBaja(m)}
      >
        <p className="codigo max-h-32 overflow-y-auto text-cuerpo font-bold">{elegidos.map((t) => t.codigo).join(", ")}</p>
      </ConfirmDialog>
    </div>
  );
}
