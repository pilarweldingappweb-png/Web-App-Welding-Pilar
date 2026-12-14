"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Camera, FileText, ImageUp, X } from "lucide-react";
import { claseBoton } from "./Button";
import { cn } from "@/lib/cn";

type FileUploadProps = {
  etiqueta: string;
  /** `foto`: solo cámara. `factura`: cámara o PDF (§10). `imagen`: elegir una imagen (el logo). */
  modo?: "foto" | "factura" | "imagen";
  /** Texto del botón en modo `imagen` ("Cambiar logo"). */
  textoBoton?: string;
  onArchivo: (archivo: File | null) => void;
  /** Progreso de subida de 0 a 100, si se está subiendo. */
  progreso?: number | null;
  error?: string;
  className?: string;
  /** Archivo que ya viene elegido (por ejemplo, compartido desde otra app). */
  inicial?: File | null;
};

const TAMANIO_MAXIMO = 10 * 1024 * 1024; // §7: archivos de hasta 10 MB

/**
 * Subir una foto (con la cámara trasera) o un PDF, con vista previa (§5.4 y §10).
 * La compresión de imágenes se agrega en la fase de facturas y pagos.
 */
export function FileUpload({
  etiqueta,
  modo = "foto",
  onArchivo,
  progreso = null,
  error,
  className,
  inicial = null,
  textoBoton,
}: FileUploadProps) {
  const id = useId();
  const fotoRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<File | null>(inicial);
  const [vista, setVista] = useState<string | null>(() => (inicial?.type.startsWith("image/") ? URL.createObjectURL(inicial) : null));
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (vista) URL.revokeObjectURL(vista);
    };
  }, [vista]);

  function elegir(lista: FileList | null) {
    const elegido = lista?.[0] ?? null;
    if (elegido && elegido.size > TAMANIO_MAXIMO) {
      setErrorLocal("El archivo pesa más de 10 MB. Sacá la foto de nuevo o elegí otro PDF.");
      return;
    }
    setErrorLocal(null);
    setArchivo(elegido);
    setVista(elegido && elegido.type.startsWith("image/") ? URL.createObjectURL(elegido) : null);
    onArchivo(elegido);
  }

  function quitar() {
    setArchivo(null);
    setVista(null);
    onArchivo(null);
    if (fotoRef.current) fotoRef.current.value = "";
    if (pdfRef.current) pdfRef.current.value = "";
  }

  const mensajeError = errorLocal ?? error;

  return (
    <fieldset className={cn("flex min-w-0 flex-col gap-2.5", className)} aria-describedby={`${id}-error`}>
      <legend className="mb-2 text-cuerpo font-bold">{etiqueta}</legend>

      {archivo ? (
        <div className="flex items-center gap-3 rounded-tarjeta border-[1.5px] border-borde bg-tarjeta p-3">
          {vista ? (
            // eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:)
            <img src={vista} alt="Vista previa" className="size-18 shrink-0 rounded-boton-s object-cover" />
          ) : (
            <span className="flex size-18 shrink-0 items-center justify-center rounded-boton-s bg-hover">
              <FileText aria-hidden className="size-8 text-tinta-media" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-cuerpo font-bold">{archivo.name}</p>
            <p className="text-minimo text-tinta-suave">{new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 }).format(archivo.size / 1024 / 1024)}&nbsp;MB</p>
            {progreso !== null && (
              <div
                role="progressbar"
                aria-label="Subiendo archivo"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progreso}
                className="mt-1.5 h-2 overflow-hidden rounded-full bg-divisor"
              >
                <div className="h-full bg-accion" style={{ width: `${progreso}%` }} />
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={quitar}
            aria-label="Quitar archivo"
            className="flex size-11 shrink-0 items-center justify-center rounded-boton-s hover:bg-hover"
          >
            <X aria-hidden className="size-6" />
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2.5">
          {modo === "imagen" ? (
            <label className={claseBoton({ variante: "outline", tamanio: "M", className: "flex-1 basis-40" })}>
              <ImageUp aria-hidden />
              <span>{textoBoton ?? "Elegir imagen"}</span>
              <input ref={fotoRef} type="file" accept="image/png,image/jpeg" className="sr-only" onChange={(e) => elegir(e.target.files)} />
            </label>
          ) : (
          <label className={claseBoton({ variante: "outline", tamanio: "M", className: "flex-1 basis-40" })}>
            <Camera aria-hidden />
            <span>Sacar foto</span>
            <input
              ref={fotoRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => elegir(e.target.files)}
            />
          </label>
          )}
          {modo === "factura" && (
            <label className={claseBoton({ variante: "outline", tamanio: "M", className: "flex-1 basis-40" })}>
              <FileText aria-hidden />
              <span>Elegir PDF</span>
              <input
                ref={pdfRef}
                type="file"
                accept="application/pdf,image/*"
                className="sr-only"
                onChange={(e) => elegir(e.target.files)}
              />
            </label>
          )}
        </div>
      )}

      <p id={`${id}-error`} role={mensajeError ? "alert" : undefined} className="text-secundario font-bold text-peligro-texto empty:hidden">
        {mensajeError}
      </p>
    </fieldset>
  );
}
