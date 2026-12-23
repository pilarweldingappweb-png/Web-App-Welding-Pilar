"use client";

import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, Save } from "lucide-react";
import { ActionBar } from "@/components/ui/ActionBar";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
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
  const [falta, setFalta] = useState<"firma" | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [confirmarSinFirma, setConfirmarSinFirma] = useState(false);
  // La firma ya subida no se vuelve a subir en el reintento (salvo que la cambie).
  const firmaSubida = useRef<{ png: string; ruta: string } | null>(null);
  const entregas = items.filter((i) => i.accion === "entrega").length;
  const retiros = items.length - entregas;
  // El nombre es opcional (decisión 15/12): con la firma alcanza.
  const listo = firmado;

  /** `sinFirma`: no hay nadie para firmar (Ivana, 23/12). El remito sale igual y dice "Sin firma". */
  async function guardar(sinFirma = false) {
    setError(null);
    const png = sinFirma ? null : (pad.current?.aPng() ?? null);
    if (!png && !sinFirma) {
      setFalta("firma");
      setError("Falta la firma de quien recibe.");
      zonaFirma.current?.focus();
      return;
    }
    setFalta(null);
    setGuardando(true);
    try {
      const supabase = supabaseNavegador();
      if (png && firmaSubida.current?.png !== png) {
        // Ruta nueva por firma: si la borra y firma de nuevo, no pisa la anterior.
        const ruta = `${visitaId}/${Date.now()}.png`;
        const { error: e } = await supabase.storage.from("firmas").upload(ruta, pngABlob(png), { contentType: "image/png" });
        if (e) throw e;
        firmaSubida.current = { png, ruta };
      }
      const { data: remito, error: e2 } = await supabase.rpc("cerrar_visita", {
        p_visita: visitaId,
        p_firma_path: png ? firmaSubida.current?.ruta : undefined,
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

  const resumen = [entregas > 0 && `Entregás ${entregas}`, retiros > 0 && `Retirás ${retiros}`].filter(Boolean).join(" · ");

  const faltan = [!firmado && "firma"].filter(Boolean).join(" y ");

  return (
    <div className="flex flex-1 flex-col gap-4">
      <h1 className="text-display compu:text-h1-compu">Cerrar la entrega</h1>
      {/* Taller claro (03-cerrar-entrega): el único bloque azul marino de la pantalla es lo que firma el cliente. */}
      <section aria-labelledby="titulo-cierre" className="superficie-oscura flex flex-col gap-3 rounded-tarjeta bg-marca-oscuro p-4 text-blanco">
        <div>
          <p className="text-cuerpo text-sobre-oscuro-suave">Lo que firma el cliente</p>
          <h2 id="titulo-cierre" className="text-h2 [overflow-wrap:anywhere]">
            {cliente}
          </h2>
        </div>
        <p className="sr-only">{resumen}</p>
        <div aria-hidden className="grid grid-cols-2 gap-2.5">
          <span className="flex flex-col rounded-boton-m bg-blanco/10 px-3.5 py-2.5">
            <span className="cifra text-cifra">{entregas}</span>
            <span className="text-cuerpo">Entregás</span>
          </span>
          <span className="flex flex-col rounded-boton-m bg-blanco/10 px-3.5 py-2.5">
            <span className="cifra text-cifra">{retiros}</span>
            <span className="text-cuerpo">Retirás</span>
          </span>
        </div>
        <ul className="flex flex-col gap-1">
          {items.map((i) => (
            <li key={i.tuboId} className="flex flex-wrap items-baseline justify-between gap-x-3 text-cuerpo">
              <span className="codigo font-bold">{i.codigo}</span>
              <span className="text-sobre-oscuro-suave">
                {i.gas} · {i.accion === "entrega" ? "Entregás" : "Retirás"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {error && (
        <div role="alert">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}

      <ol aria-label="Pasos para cerrar la entrega" className="flex flex-col divide-y divide-divisor overflow-hidden rounded-tarjeta border border-divisor bg-tarjeta">
        <Paso hecho titulo={`Tubos (${items.length})`} href={`/visita/${visitaId}`} />
        <Paso hecho={firmado} marcado={falta === "firma"} activo titulo="Firma" onTocar={() => zonaFirma.current?.focus()}>
          <div ref={zonaFirma} tabIndex={-1} className={cn("rounded-tarjeta outline-offset-4", falta === "firma" && "outline-2 outline-peligro")}>
            {/* Con el celu girado, la firma ocupa la pantalla. */}
            <SignaturePad
              ref={pad}
              claseLienzo="h-56 bg-papel [@media(orientation:landscape)_and_(max-height:32rem)]:h-[80dvh]"
              onCambio={(f) => {
                setFirmado(f);
                if (f && falta === "firma") {
                  setFalta(null);
                  setError(null);
                }
              }}
            />
          </div>
        </Paso>
        <Paso hecho={nombre.trim().length > 0} opcional titulo="Nombre de quien recibe" onTocar={() => campoNombre.current?.focus()}>
          <Campo
            ref={campoNombre}
            etiqueta="Nombre de quien recibe (opcional)"
            etiquetaOculta
            placeholder="Por ejemplo: Juan"
            autoComplete="off"
            autoCapitalize="words"
            value={nombre}
            onChange={(e) => {
              setNombre(e.target.value);
            }}
          />
        </Paso>
      </ol>

      <ActionBar nota={listo ? undefined : `Falta: ${faltan}`}>
        <Button
          tamanio="L"
          ancho
          className="aria-disabled:pointer-events-auto!"
          aria-disabled={!listo || undefined}
          icono={<Save aria-hidden />}
          procesando={guardando}
          onClick={() => void guardar()}
        >
          {firmado && error === frase("sin_conexion") ? "Reintentar" : "Guardar remito"}
        </Button>
        {!firmado && (
          <Button variante="outline" tamanio="M" ancho className="[@media(orientation:landscape)_and_(max-height:32rem)]:hidden" disabled={guardando} onClick={() => setConfirmarSinFirma(true)}>
            Guardar sin firma
          </Button>
        )}
      </ActionBar>
      <ConfirmDialog
        abierto={confirmarSinFirma}
        titulo="¿Guardás el remito sin firma?"
        mensaje="El remito va a decir «Sin firma». Después no se puede agregar."
        textoConfirmar="Sí, guardar sin firma"
        onCancelar={() => setConfirmarSinFirma(false)}
        onConfirmar={() => {
          setConfirmarSinFirma(false);
          void guardar(true);
        }}
      />
    </div>
  );
}

function Paso({
  hecho,
  marcado = false,
  opcional = false,
  activo = false,
  titulo,
  href,
  onTocar,
  children,
}: {
  hecho: boolean;
  marcado?: boolean;
  opcional?: boolean;
  activo?: boolean;
  titulo: string;
  href?: string;
  onTocar?: () => void;
  children?: ReactNode;
}) {
  const contenido = (
    <>
      <span
        aria-hidden
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full border-2",
          hecho ? "border-ok bg-ok text-blanco" : marcado ? "border-peligro text-peligro" : activo ? "border-accion" : "border-borde text-tinta-suave",
        )}
      >
        {hecho ? <Check className="size-5" strokeWidth={3} /> : null}
      </span>
      <span className={cn("flex-1 text-cuerpo-l font-bold", marcado && "text-peligro-texto")}>{titulo}</span>
      <span className={cn("text-secundario", hecho ? "font-bold text-ok-texto" : "text-tinta-media")}>{hecho ? "Listo" : opcional ? "Opcional" : "Falta"}</span>
    </>
  );
  const clase = "flex min-h-14 w-full items-center gap-3 px-4 py-1 text-left hover:bg-hover";
  return (
    <li className="flex flex-col">
      {href ? (
        <Link href={href} className={clase}>
          {contenido}
        </Link>
      ) : (
        <button type="button" onClick={onTocar} className={clase}>
          {contenido}
        </button>
      )}
      {children && <div className="px-4 pb-4">{children}</div>}
    </li>
  );
}
