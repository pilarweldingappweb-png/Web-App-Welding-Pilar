"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { guardarContrasenaNueva } from "../acciones";

export function FormRestablecer() {
  const router = useRouter();
  const [contrasena, setContrasena] = useState("");
  const [repetir, setRepetir] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (contrasena !== repetir) return setError("Las dos contraseñas no son iguales.");
    setProcesando(true);
    const r = await guardarContrasenaNueva(contrasena);
    setProcesando(false);
    if (!r.ok) return setError(r.error ?? null);
    router.replace("/clave");
  }

  return (
    <form method="post" onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {error && (
        <div role="alert">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}
      <Campo etiqueta="Contraseña nueva" type="password" autoComplete="new-password" value={contrasena} onChange={(e) => setContrasena(e.target.value)} />
      <Campo etiqueta="Repetila" type="password" autoComplete="new-password" value={repetir} onChange={(e) => setRepetir(e.target.value)} />
      <Button type="submit" tamanio="L" ancho procesando={procesando}>
        Guardar contraseña
      </Button>
    </form>
  );
}
