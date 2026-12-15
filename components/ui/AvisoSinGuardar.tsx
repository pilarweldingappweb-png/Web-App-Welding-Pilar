"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "./Button";

/**
 * "¿Salís sin guardar?" (auditoría 14/12): con datos cargados y sin guardar, avisa antes de irse por un link
 * de la app, con Volver del celu o del navegador, o al recargar o cerrar la pestaña.
 *
 * Para atajar Volver se agrega una entrada repetida al historial mientras hay cambios; al guardar,
 * `liberar()` la saca antes de navegar, para que Volver no traiga de nuevo el formulario vacío.
 */
export function useAvisoSinGuardar(sucio: boolean, titulo = "¿Salís sin guardar?") {
  const router = useRouter();
  const [destino, setDestino] = useState<string | "atras" | null>(null);
  const sucioRef = useRef(sucio);
  const repetida = useRef(false);
  const ignorarPop = useRef<(() => void) | null>(null);
  // Después de guardar ya no se vuelve a atajar nada (si no, la entrada repetida vuelve a aparecer).
  const liberado = useRef(false);

  useEffect(() => {
    sucioRef.current = sucio && !liberado.current;
    if (sucioRef.current && !repetida.current) {
      window.history.pushState(window.history.state, "", window.location.href);
      repetida.current = true;
    }
  }, [sucio]);

  useEffect(() => {
    function antesDeSalir(e: BeforeUnloadEvent) {
      if (!sucioRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    }
    function alHacerClick(e: MouseEvent) {
      if (!sucioRef.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement) || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      // Antes que el Link de Next (que escucha en la raíz de React): no navega hasta que se confirme.
      e.preventDefault();
      e.stopPropagation();
      setDestino(url.pathname + url.search + url.hash);
    }
    function alVolver() {
      if (ignorarPop.current) {
        const listo = ignorarPop.current;
        ignorarPop.current = null;
        listo();
        return;
      }
      if (!repetida.current) return;
      // Volvió a la entrada original (misma dirección): se queda acá y pregunta.
      repetida.current = false;
      if (!sucioRef.current) return;
      window.history.pushState(window.history.state, "", window.location.href);
      repetida.current = true;
      setDestino("atras");
    }
    window.addEventListener("beforeunload", antesDeSalir);
    document.addEventListener("click", alHacerClick, true);
    window.addEventListener("popstate", alVolver);
    return () => {
      window.removeEventListener("beforeunload", antesDeSalir);
      document.removeEventListener("click", alHacerClick, true);
      window.removeEventListener("popstate", alVolver);
    };
  }, []);

  /** Deja salir sin preguntar (después de guardar): saca la entrada repetida del historial. */
  const liberar = useCallback(async () => {
    liberado.current = true;
    sucioRef.current = false;
    if (!repetida.current) return;
    repetida.current = false;
    await new Promise<void>((listo) => {
      ignorarPop.current = listo;
      window.history.back();
      // Por si el navegador no avisa: no se queda esperando.
      setTimeout(() => {
        if (ignorarPop.current === listo) {
          ignorarPop.current = null;
          listo();
        }
      }, 400);
    });
  }, []);

  async function salir() {
    const a = destino;
    setDestino(null);
    await liberar();
    if (a === "atras") window.history.back();
    else if (a) router.push(a);
  }

  const dialogo = <DialogoSalir titulo={titulo} abierto={destino !== null} onQuedarse={() => setDestino(null)} onSalir={() => void salir()} />;
  return { dialogo, liberar };
}

function DialogoSalir({ titulo, abierto, onQuedarse, onSalir }: { titulo: string; abierto: boolean; onQuedarse: () => void; onSalir: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);
  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={`${id}-titulo`}
      aria-describedby={`${id}-mensaje`}
      onClose={onQuedarse}
      className="m-auto w-[calc(100%-2.5rem)] max-w-md rounded-tarjeta bg-tarjeta p-0 text-tinta backdrop:bg-velo"
    >
      <div className="flex flex-col gap-4 p-5">
        <h2 id={`${id}-titulo`} className="text-h2">
          {titulo}
        </h2>
        <p id={`${id}-mensaje`} className="text-cuerpo text-tinta-media">
          Lo que cargaste en esta pantalla se pierde.
        </p>
        <div className="flex flex-wrap-reverse gap-2.5">
          <Button variante="outline" className="flex-1 basis-36" onClick={onSalir}>
            Salir sin guardar
          </Button>
          <Button className="flex-1 basis-36" onClick={onQuedarse}>
            Seguir cargando
          </Button>
        </div>
      </div>
    </dialog>
  );
}
