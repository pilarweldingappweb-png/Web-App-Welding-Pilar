"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, Save } from "lucide-react";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { SignaturePad, type SignaturePadHandle } from "@/components/ui/SignaturePad";
import { cn } from "@/lib/cn";
import { codigoDeError, frase, mensajeDeError } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";

type Item = { tuboId: string; codigo: string; gas: string; accion: "entrega" | "retiro" };
type Props = { visitaId: string; cliente: string; items: Item[] };

function pngABlob(dataUrl: string): Blob {
  const [, base64 = ""] = dataUrl.split(",");
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return new Blob([bytes], { type: "image/png" });
}

/**
 * Cerrar la entrega (§9.8 y benchmarking UX 1.2, Route4Me y Onfleet): arriba, en grande, lo que se firma; los
 * pasos con tilde (tubos, firma, nombre) y "Guardar remito", que se activa con todo completo. Si se toca antes,
 * se marca el paso que falta y el foco va ahí. Si se corta la señal, la firma y el nombre quedan para reintentar (§11).
 */
export function Firma({ visitaId, cliente, items }: Props) {
  const router = useRouter();
  const pad = useRef<SignaturePadHandle>(null);
  const zonaFirma = useRef<HTMLDivElement>(null);
  const campoNombre = useRef<HTMLInputElement>(null);
  const [firmado, setFirmado] = useState(false);
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [falta, setFalta] = useState<"firma" | "nombre" | null>(null);
  const [guardando, setGuardando] = useState(false);
  // La firma ya subida no se vuelve a subir en el reintento (salvo que la cambie).
  const firmaSubida = useRef<{ png: string; ruta: string } | null>(null);
  const entregas = items.filter((i) => i.accion === "entrega").length;
  const retiros = items.length - entregas;
  const listo = firmado && nombre.trim().length > 0;

  async function guardar() {
    setError(null);
    const png = pad.current?.aPng() ?? null;
    if (!png) {
      setFalta("firma");
      setError("Falta la firma de quien recibe.");
      zonaFirma.current?.focus();
      return;
    }
    if (!nombre.trim()) {
      setFalta("nombre");
      setError("Falta el nombre de quien recibe.");
      campoNombre.current?.focus();
      return;
    }
    setFalta(null);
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
        p_firmante: nombre.trim(),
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

  const resumen = [entregas > 0 && `Entregás ${entregas}`, retiros > 0 && `Retirás ${retiros}`].filter(Boolean).join(" · ");

  return (
    <div className="flex flex-col gap-5">
      {/* Lo que el cliente lee antes de firmar. */}
      <section aria-labelledby="titulo-cierre" className="flex flex-col gap-2 rounded-tarjeta border-[1.5px] border-borde bg-tarjeta p-4">
        <p className="text-cuerpo font-bold text-tinta-media">Cerrar la entrega</p>
        <h1 id="titulo-cierre" className="text-display compu:text-h1-compu">
          {cliente}
        </h1>
        <p className="text-h2">{resumen}</p>
        <ul className="flex flex-col gap-1">
          {items.map((i) => (
            <li key={i.tuboId} className="flex items-baseline justify-between gap-3 text-cuerpo">
              <span>
                <span className="codigo font-bold">{i.codigo}</span> <span className="text-tinta-media">· {i.gas}</span>
              </span>
              <span className={cn("shrink-0 font-bold", i.accion === "entrega" ? "text-info" : "text-retiro")}>{i.accion === "entrega" ? "Entregás" : "Retirás"}</span>
            </li>
          ))}
        </ul>
      </section>

      <ol aria-label="Pasos para cerrar la entrega" className="flex flex-col gap-1">
        <Paso hecho titulo={`Tubos (${items.length})`} href={`/visita/${visitaId}`} />
        <Paso hecho={firmado} marcado={falta === "firma"} titulo="Firma" onTocar={() => zonaFirma.current?.focus()} />
        <Paso hecho={nombre.trim().length > 0} marcado={falta === "nombre"} titulo="Nombre de quien recibe" onTocar={() => campoNombre.current?.focus()} />
      </ol>

      {error && (
        <div role="alert">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}
      <div ref={zonaFirma} tabIndex={-1} className={cn("rounded-tarjeta outline-offset-4", falta === "firma" && "outline-2 outline-peligro")}>
        {/* Con el celu girado, la firma ocupa la pantalla. */}
        <SignaturePad
          ref={pad}
          claseLienzo="h-64 [@media(orientation:landscape)_and_(max-height:32rem)]:h-[80dvh]"
          onCambio={(f) => {
            setFirmado(f);
            if (f && falta === "firma") {
              setFalta(null);
              setError(null);
            }
          }}
        />
      </div>
      <Campo
        ref={campoNombre}
        etiqueta="Nombre de quien recibe"
        autoComplete="off"
        autoCapitalize="words"
        value={nombre}
        error={falta === "nombre" ? "Escribí el nombre de quien recibe los tubos." : undefined}
        onChange={(e) => {
          setNombre(e.target.value);
          if (falta === "nombre") {
            setFalta(null);
            setError(null);
          }
        }}
      />
      <Button
        tamanio="L"
        ancho
        className="min-h-16 aria-disabled:pointer-events-auto!"
        aria-disabled={!listo || undefined}
        icono={<Save aria-hidden />}
        procesando={guardando}
        onClick={guardar}
      >
        {error === frase("sin_conexion") ? "Reintentar" : "Guardar remito"}
      </Button>
    </div>
  );
}

function Paso({ hecho, marcado = false, titulo, href, onTocar }: { hecho: boolean; marcado?: boolean; titulo: string; href?: string; onTocar?: () => void }) {
  const contenido = (
    <>
      <span
        aria-hidden
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full border-2",
          hecho ? "border-ok bg-ok text-blanco" : marcado ? "border-peligro text-peligro" : "border-borde text-tinta-suave",
        )}
      >
        {hecho ? <Check className="size-5" strokeWidth={3} /> : null}
      </span>
      <span className={cn("flex-1 text-cuerpo-l font-bold", marcado && "text-peligro-texto")}>{titulo}</span>
      <span className="text-secundario text-tinta-media">{hecho ? "Listo" : "Falta"}</span>
    </>
  );
  const clase = "flex min-h-12 w-full items-center gap-3 rounded-boton-s px-2 text-left hover:bg-hover";
  return (
    <li>
      {href ? (
        <Link href={href} className={clase}>
          {contenido}
        </Link>
      ) : (
        <button type="button" onClick={onTocar} className={clase}>
          {contenido}
        </button>
      )}
    </li>
  );
}
