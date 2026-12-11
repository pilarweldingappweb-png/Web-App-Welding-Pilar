"use client";

import { useState } from "react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { LinkTextButton } from "@/components/ui/LinkText";
import { NumberKeypad } from "@/components/ui/NumberKeypad";

/** "No lee: escribir el número grabado" (§9.4): teclado de números, o el código completo si tiene letras. */
export function EntradaManual({
  abierta,
  onCerrar,
  onBuscar,
  buscando,
}: {
  abierta: boolean;
  onCerrar: () => void;
  onBuscar: (texto: string) => void;
  buscando: boolean;
}) {
  const [numero, setNumero] = useState("");
  const [conLetras, setConLetras] = useState(false);

  return (
    <BottomSheet abierto={abierta} onCerrar={onCerrar} titulo="Escribí el número grabado">
      <div className="flex flex-col gap-4 text-tinta">
        <p className="text-cuerpo text-tinta-media">Está en la chapita del metal, por ejemplo 1130291.</p>
        {conLetras ? (
          <Campo
            etiqueta="Código del tubo"
            value={numero}
            onChange={(e) => setNumero(e.target.value)}
            autoCapitalize="characters"
            autoComplete="off"
            autoFocus
          />
        ) : (
          <>
            <output
              aria-live="polite"
              aria-label="Número escrito"
              className="codigo flex min-h-16 items-center justify-center rounded-boton-m border-[1.5px] border-tinta bg-tarjeta px-4 text-[2rem] font-extrabold tracking-wider"
            >
              {numero || <span className="text-tinta-suave">· · · · · · ·</span>}
            </output>
            <NumberKeypad
              onDigito={(d) => setNumero((n) => (n.length < 14 ? n + d : n))}
              onBorrar={() => setNumero((n) => n.slice(0, -1))}
            />
          </>
        )}
        <Button
          tamanio="L"
          ancho
          disabled={!numero.trim()}
          procesando={buscando}
          onClick={() => {
            onBuscar(numero);
            setNumero("");
          }}
        >
          Buscar tubo
        </Button>
        <LinkTextButton className="self-center" onClick={() => setConLetras((v) => !v)}>
          {conLetras ? "Volver al teclado de números" : "¿Tiene letras? Escribí el código completo"}
        </LinkTextButton>
      </div>
    </BottomSheet>
  );
}
