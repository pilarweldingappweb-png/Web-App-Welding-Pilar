"use client";

import { useEffect, useState } from "react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { LinkTextButton } from "@/components/ui/LinkText";
import { NumberKeypad } from "@/components/ui/NumberKeypad";
import { StatusText } from "@/components/ui/StatusText";

/** "No lee: escribir el número grabado" (§9.4): teclado de números, o el código completo si tiene letras. */
export function EntradaManual({
  abierta,
  onCerrar,
  onBuscar,
  buscando,
  aviso,
  onSinNumero,
}: {
  abierta: boolean;
  onCerrar: () => void;
  onBuscar: (texto: string) => void;
  buscando: boolean;
  /** Lo que pasó con el tubo anterior, cuando el teclado se vuelve a abrir solo para el siguiente. */
  aviso?: string | null;
  /** El tubo no tiene número: es de un cliente y se carga a mano (23/12). Tiene que cerrar la hoja antes de navegar. */
  onSinNumero?: () => void;
}) {
  const [numero, setNumero] = useState("");
  const [conLetras, setConLetras] = useState(false);

  function buscarAhora(texto: string) {
    if (!texto.trim() || buscando) return;
    onBuscar(texto);
    setNumero("");
  }

  // Teclado físico (compu o lector USB/Bluetooth): números, borrar y Enter. Si llega una letra, pasa al código completo.
  useEffect(() => {
    if (!abierta || conLetras) return;
    function tecla(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        setNumero((n) => (n.length < 14 ? n + e.key : n));
      } else if (e.key === "Backspace") {
        e.preventDefault();
        setNumero((n) => n.slice(0, -1));
      } else if (e.key === "Enter") {
        e.preventDefault();
        (document.getElementById("buscar-tubo-manual") as HTMLButtonElement | null)?.click();
      } else if (/^[a-z]$/i.test(e.key)) {
        e.preventDefault();
        setConLetras(true);
        setNumero((n) => n + e.key.toUpperCase());
      }
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [abierta, conLetras]);

  return (
    <BottomSheet abierto={abierta} onCerrar={onCerrar} titulo="Escribí el número grabado" sinGuardar={numero.length > 0}>
      <div className="flex flex-col gap-4 text-tinta">
        {aviso ? (
          <p role="status" className="text-cuerpo font-bold">
            <StatusText tono="ok">{aviso}</StatusText>
          </p>
        ) : (
          <p className="text-cuerpo text-tinta-media">Está en la chapita del metal, por ejemplo 1130291.</p>
        )}
        {conLetras ? (
          <Campo
            etiqueta="Código del tubo"
            value={numero}
            onChange={(e) => setNumero(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                buscarAhora(numero);
              }
            }}
            autoCapitalize="characters"
            autoComplete="off"
            autoFocus
          />
        ) : (
          <>
            <output
              aria-live="polite"
              aria-label="Número escrito"
              className="codigo flex min-h-16 items-center justify-center rounded-boton-m border-[1.5px] border-borde-campo bg-tarjeta focus:border-marca px-4 text-[2rem] font-extrabold tracking-wider"
            >
              {numero || <span className="text-tinta-suave">· · · · · · ·</span>}
            </output>
            <NumberKeypad
              compacto
              onDigito={(d) => setNumero((n) => (n.length < 14 ? n + d : n))}
              onBorrar={() => setNumero((n) => n.slice(0, -1))}
            />
          </>
        )}
        <LinkTextButton className="self-center" onClick={() => setConLetras((v) => !v)}>
          {conLetras ? "Volver al teclado de números" : "¿Tiene letras? Escribí el código completo"}
        </LinkTextButton>
        {onSinNumero && (
          <LinkTextButton className="self-center" onClick={onSinNumero}>
            ¿No tiene número? Cargar tubo de un cliente
          </LinkTextButton>
        )}
        {/* Fijo abajo de la hoja: siempre a la vista, aunque el teclado no entre entero en pantallas bajas. */}
        <div className="sticky bottom-0 -mx-5 -mb-5 bg-tarjeta px-5 pt-2 pb-5 pb-seguro">
          <Button id="buscar-tubo-manual" tamanio="L" ancho disabled={!numero.trim()} procesando={buscando} onClick={() => buscarAhora(numero)}>
            Buscar tubo
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}
