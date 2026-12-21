"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { useAvisoSinGuardar } from "@/components/ui/AvisoSinGuardar";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { FileUpload } from "@/components/ui/FileUpload";
import { useToast } from "@/components/ui/Toast";
import { subirArchivo } from "@/lib/archivos";
import { formatearDinero } from "@/lib/dinero";
import { soloNumeros, type FacturaLeida } from "@/lib/factura-arca";
import { leerFacturaArchivo } from "@/lib/pdfjs-navegador";
import { codigoDeError, mensajeDeError, frase } from "@/lib/errores";
import { esquemaFactura, leerMonto, type DatosFactura } from "@/lib/esquemas-cuenta";
import { supabaseNavegador } from "@/lib/supabase/navegador";

type Props = {
  clienteId: string;
  hoy: string;
  periodo: string;
  importe: number | null;
  /** Archivo que ya viene adjunto (compartido desde otra app). */
  archivoInicial?: File | null;
  /** Si está, se llama al guardar en lugar de ir a la cuenta del cliente. */
  onGuardada?: (numero: string) => void;
  /** Días a los que vence sola una factura sin "Vence" (Configuración → Avisos). Solo para la ayuda del campo. */
  diasVence?: number;
  /** CUIT del cliente: si el PDF de ARCA es de otro CUIT, se avisa. */
  cuitCliente?: string | null;
};

/** Cargar factura (§9.12): número, fecha (hoy), vencimiento, importe, período y archivo. */
export function FormFactura({ clienteId, hoy, periodo, importe, archivoInicial = null, onGuardada, diasVence, cuitCliente = null }: Props) {
  const router = useRouter();
  const { mostrar } = useToast();
  const [archivo, setArchivo] = useState<File | null>(archivoInicial);
  const [error, setError] = useState<string | null>(null);
  // La ruta subida se reusa si el guardado falla y se reintenta.
  const [rutaSubida, setRutaSubida] = useState<{ archivo: File; ruta: string } | null>(null);
  const [listo, setListo] = useState(false);
  const [leida, setLeida] = useState<{ otroCuit: string | null } | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setListo(true), []);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<DatosFactura>({
    resolver: zodResolver(esquemaFactura),
    defaultValues: { numero: "", fecha: hoy, vencimiento: "", importe: importe ? formatearDinero(importe).replace("$", "").trim() : "", periodo, notas: "" },
  });
  /** PDF de ARCA (Rubén, 21/12): número, fecha, vencimiento, período e importe se llenan solos. */
  function aplicarLeida(d: FacturaLeida | null) {
    if (!d) return;
    const opciones = { shouldDirty: true, shouldValidate: true } as const;
    setValue("numero", d.numero, opciones);
    setValue("fecha", d.fecha, opciones);
    if (d.vencimiento) setValue("vencimiento", d.vencimiento, opciones);
    if (d.periodo) setValue("periodo", d.periodo, opciones);
    setValue("importe", formatearDinero(d.importe).replace("$", "").trim(), opciones);
    const otro = d.cuit && cuitCliente && soloNumeros(cuitCliente) !== d.cuit ? d.cuit : null;
    setLeida({ otroCuit: otro });
  }

  function completarDesdePdf(a: File | null) {
    setLeida(null);
    if (a) void leerFacturaArchivo(a).then(aplicarLeida);
  }

  useEffect(() => {
    // Archivo compartido desde otra app: se lee al abrir.
    if (archivoInicial) void leerFacturaArchivo(archivoInicial).then(aplicarLeida);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { dialogo, liberar } = useAvisoSinGuardar((isDirty || archivo !== archivoInicial) && !isSubmitting);

  async function guardar(d: DatosFactura) {
    setError(null);
    try {
      let ruta: string | null = null;
      if (archivo) {
        ruta = rutaSubida?.archivo === archivo ? rutaSubida.ruta : await subirArchivo("facturas", clienteId, archivo);
        setRutaSubida({ archivo, ruta });
      }
      const { error: e } = await supabaseNavegador()
        .from("facturas")
        .insert({
          cliente_id: clienteId,
          numero: d.numero.trim(),
          fecha: d.fecha,
          vencimiento: d.vencimiento || null,
          importe: leerMonto(d.importe)!,
          periodo: d.periodo || null,
          archivo_path: ruta,
          notas: d.notas || null,
        });
      if (e) {
        if (codigoDeError(e) === "duplicado") {
          setError(`Ya existe la factura N° ${d.numero.trim()} de este cliente.`);
          return;
        }
        throw e;
      }
      mostrar(`Listo: factura ${d.numero.trim()} cargada`);
      await liberar();
      if (onGuardada) {
        onGuardada(d.numero.trim());
        return;
      }
      router.replace(`/clientes/${clienteId}?ver=cuenta`);
      router.refresh();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }

  return (
    <>
    {dialogo}
    {/* Compu (19/12): dos columnas, número, fechas e importe a la izquierda; período, nota y archivo a la derecha.
        Entra en una pantalla. */}
    <form
      method="post"
      onSubmit={handleSubmit(guardar)}
      noValidate
      className="flujo-ancho flex flex-col gap-5 compu:grid compu:max-w-[72rem] compu:grid-cols-2 compu:items-start compu:gap-x-10"
    >
      {error && (
        <div role="alert" className="compu:col-span-2">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}
      {leida && (
        <div role="status" className="compu:col-span-2">
          {leida.otroCuit ? (
            <AlertRow tono="alerta" titulo={`Esta factura es del CUIT ${leida.otroCuit}, no de este cliente.`} bajada="Fijate si elegiste el cliente correcto antes de guardar." />
          ) : (
            <AlertRow tono="ok" titulo="Leímos la factura: revisá los datos y guardá." />
          )}
        </div>
      )}
      <div className="flex flex-col gap-5">
      <Campo etiqueta="Número de factura" autoComplete="off" error={errors.numero?.message} {...register("numero")} />
      {/* Una debajo de la otra en el celu: lado a lado no entraban en el iPhone (QA 15/12). */}
      <div className="grid gap-3 sm:grid-cols-2 [&>*]:min-w-0">
        <Campo etiqueta="Fecha" type="date" error={errors.fecha?.message} {...register("fecha")} />
        <Campo
          etiqueta="Vence (opcional)"
          type="date"
          ayuda={
            diasVence === 0
              ? "Si lo dejás vacío, no vence."
              : diasVence
                ? `Si lo dejás vacío, vence a los ${diasVence} días de la fecha.`
                : "Si lo dejás vacío, vence solo según Configuración → Avisos."
          }
          error={errors.vencimiento?.message}
          {...register("vencimiento")}
        />
      </div>
      <Campo etiqueta="Importe" inputMode="decimal" placeholder="50.000" autoComplete="off" error={errors.importe?.message} className="[&_input]:cifra [&_input]:text-h2" {...register("importe")} />
      </div>
      <div className="flex flex-col gap-5">
      <Campo etiqueta="Período (opcional)" type="month" error={errors.periodo?.message} ayuda="El mes que cobra esta factura." {...register("periodo")} />
      <Campo etiqueta="Nota (opcional)" maxLength={300} error={errors.notas?.message} ayuda="Algo para acordarte, por ejemplo: incluye acarreo." {...register("notas")} />
      <FileUpload etiqueta="Archivo de la factura" modo="factura" onArchivo={(a) => {
          setArchivo(a);
          completarDesdePdf(a);
        }} inicial={archivoInicial} />
      </div>
      <Button type="submit" tamanio="L" ancho className="compu:col-start-1" procesando={isSubmitting} disabled={!listo}>
        {error === frase("sin_conexion") ? "Reintentar" : "Guardar factura"}
      </Button>
    </form>
    </>
  );
}
