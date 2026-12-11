"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { SignaturePad, type SignaturePadHandle } from "@/components/ui/SignaturePad";
import { codigoDeError, frase, mensajeDeError } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";

type Props = { visitaId: string; cliente: string; cantidad: number };

function pngABlob(dataUrl: string): Blob {
  const [, base64 = ""] = dataUrl.split(",");
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return new Blob([bytes], { type: "image/png" });
}

/**
 * Firma (§9.8): firma grande, "Borrar", nombre de quien recibe y "Guardar remito".
 * Si se corta la señal, la firma y el nombre quedan en pantalla para reintentar (§11).
 */
export function Firma({ visitaId, cliente, cantidad }: Props) {
  const router = useRouter();
  const pad = useRef<SignaturePadHandle>(null);
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  // La firma ya subida no se vuelve a subir en el reintento (salvo que la cambie).
  const firmaSubida = useRef<{ png: string; ruta: string } | null>(null);

  async function guardar() {
    setError(null);
    const png = pad.current?.aPng() ?? null;
    if (!png) {
      setError("Falta la firma de quien recibe.");
      return;
    }
    setGuardando(true);
    try {
      const supabase = supabaseNavegador();
      if (firmaSubida.current?.png !== png) {
        // Ruta nueva por firma: si la borra y firma de nuevo, no pisa la anterior.
        const ruta = `${visitaId}/${Date.now()}.png`;
        const { error: e } = await supabase.storage.from("firmas").upload(ruta, pngABlob(png), { contentType: "image/png" });
        if (e) throw e;
        firmaSubida.current = { png, ruta };
      }
      const { data: remito, error: e2 } = await supabase.rpc("cerrar_visita", {
        p_visita: visitaId,
        p_firma_path: firmaSubida.current.ruta,
        p_firmante: nombre.trim() || undefined,
      });
      if (e2) throw e2;
      // El PDF se arma en el servidor (§8.7.3). Si falla, se vuelve a intentar al abrirlo.
      await fetch(`/api/remitos/${String(remito)}/pdf`, { method: "POST" }).catch(() => undefined);
      router.replace(`/remitos/${String(remito)}`);
    } catch (e) {
      const codigo = codigoDeError(e);
      setError(codigo === "desconocido" ? frase("sin_conexion") : mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-display compu:text-h1-compu">Firma de quien recibe</h1>
        <p className="text-cuerpo text-tinta-media">
          {cliente} · {cantidad === 1 ? "1 tubo" : `${cantidad} tubos`}
        </p>
      </div>
      {error && (
        <div role="alert">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}
      <div className="flex flex-col gap-2">
        <SignaturePad ref={pad} className="h-64" />
      </div>
      <Campo
        etiqueta="Nombre de quien recibe"
        autoComplete="off"
        autoCapitalize="words"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
      />
      <Button tamanio="L" ancho icono={<Save aria-hidden />} procesando={guardando} onClick={guardar}>
        {error === frase("sin_conexion") ? "Reintentar" : "Guardar remito"}
      </Button>
    </div>
  );
}
