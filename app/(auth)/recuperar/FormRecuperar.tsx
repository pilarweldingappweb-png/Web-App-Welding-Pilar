"use client";

import { useState } from "react";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { pedirRecuperacion } from "../acciones";

export function FormRecuperar({ vencido }: { vencido: boolean }) {
  const [mail, setMail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  const [procesando, setProcesando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setProcesando(true);
    const r = await pedirRecuperacion(mail);
    setProcesando(false);
    if (r.ok) {
      setEnviado(true);
      setError(null);
    } else setError(r.error ?? null);
  }

  if (enviado) {
    return (
      <AlertRow
        tono="ok"
        titulo="Listo: revisá tu mail"
        bajada="Si es el mail del dueño, en unos minutos te llega el link. Abrilo en este mismo celu o compu. Mirá también en Spam."
      />
    );
  }
  return (
    <form method="post" onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {vencido && <AlertRow tono="alerta" titulo="El link venció o ya se usó" bajada="Pedí uno nuevo y abrilo en este mismo celu o compu." />}
      {error && (
        <div role="alert">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}
      <Campo etiqueta="Tu mail" type="email" inputMode="email" autoComplete="email" value={mail} onChange={(e) => setMail(e.target.value)} />
      <Button type="submit" tamanio="L" ancho procesando={procesando}>
        Mandarme el link
      </Button>
    </form>
  );
}
