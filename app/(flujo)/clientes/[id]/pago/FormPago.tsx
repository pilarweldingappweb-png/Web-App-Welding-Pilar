"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { useAvisoSinGuardar } from "@/components/ui/AvisoSinGuardar";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FileUpload } from "@/components/ui/FileUpload";
import { useToast } from "@/components/ui/Toast";
import { subirArchivo } from "@/lib/archivos";
import { cn } from "@/lib/cn";
import { formatearDinero } from "@/lib/dinero";
import { mensajeDeError, frase } from "@/lib/errores";
import { MEDIOS, esquemaPago, leerMonto, type DatosPago } from "@/lib/esquemas-cuenta";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export type FacturaPendiente = { id: string; numero: string; fecha: string; saldo: number };

type Props = {
  clienteId: string;
  hoy: string;
  esDuenio: boolean;
  facturas: FacturaPendiente[];
  /** Saldo del cliente (solo dueño), para avisar si el pago lo supera (6.8). */
  deuda: number | null;
  /** Nombre del dueño para "Lo confirma …" (solo empleado). */
  duenio: string | null;
};

const dia = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

/** Cargar pago (§9.13). El del empleado queda a confirmar (§8.3). */
export function FormPago({ clienteId, hoy, esDuenio, facturas, deuda, duenio }: Props) {
  const router = useRouter();
  const { mostrar } = useToast();
  const [comprobante, setComprobante] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aFavor, setAFavor] = useState<{ datos: DatosPago; sobra: number } | null>(null);
  const [clave, setClave] = useState(() => crypto.randomUUID());
  const [subido, setSubido] = useState<{ archivo: File; ruta: string } | null>(null);
  const [listo, setListo] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setListo(true), []);
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<DatosPago>({
    resolver: zodResolver(esquemaPago),
    defaultValues: { importe: "", medio: "efectivo", fecha: hoy, chequeCobro: "", facturaId: "" },
  });
  const { dialogo, liberar } = useAvisoSinGuardar((isDirty || comprobante !== null) && !isSubmitting);
  const medio = useWatch({ control, name: "medio" });
  const facturaId = useWatch({ control, name: "facturaId" });

  async function enviar(d: DatosPago) {
    setError(null);
    try {
      let ruta: string | null = null;
      if (comprobante) {
        ruta = subido?.archivo === comprobante ? subido.ruta : await subirArchivo("comprobantes", clienteId, comprobante);
        setSubido({ archivo: comprobante, ruta });
      }
      const { error: e } = await supabaseNavegador().rpc("registrar_pago", {
        p_cliente: clienteId,
        p_importe: leerMonto(d.importe)!,
        p_medio: d.medio,
        p_fecha: d.fecha,
        p_cheque_fecha_cobro: d.medio === "cheque" ? d.chequeCobro : undefined,
        p_comprobante_path: ruta ?? undefined,
        p_factura_elegida: d.facturaId || undefined,
        p_idempotency: clave,
      });
      if (e) throw e;
      setClave(crypto.randomUUID());
      await liberar();
      mostrar(esDuenio ? `Listo: pago de ${formatearDinero(leerMonto(d.importe)!)} cargado` : `Listo: lo confirma ${duenio ?? "el dueño"}`);
      router.replace(esDuenio ? `/clientes/${clienteId}?ver=cuenta` : `/clientes/${clienteId}`);
      router.refresh();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }

  async function guardar(d: DatosPago) {
    const importe = leerMonto(d.importe)!;
    if (esDuenio && deuda !== null && importe > Math.max(deuda, 0)) {
      setAFavor({ datos: d, sobra: importe - Math.max(deuda, 0) });
      return;
    }
    await enviar(d);
  }

  return (
    <>
    {dialogo}
    <form method="post" onSubmit={handleSubmit(guardar)} noValidate className="flex flex-col gap-5">
      {!esDuenio && <AlertRow tono="alerta" titulo={`Lo confirma ${duenio ?? "el dueño"}.`} bajada="Hasta que lo confirme, no cambia lo que debe el cliente." />}
      {error && (
        <div role="alert">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}
      <Campo etiqueta="Importe" inputMode="decimal" placeholder="60.000" autoComplete="off" error={errors.importe?.message} className="[&_input]:cifra [&_input]:text-h2" {...register("importe")} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-cuerpo font-bold">¿Cómo pagó?</legend>
        <div className="grid grid-cols-2 gap-2.5">
          {MEDIOS.map((m) => (
            <button
              key={m.valor}
              type="button"
              aria-pressed={medio === m.valor}
              onClick={() => setValue("medio", m.valor, { shouldValidate: false })}
              className={cn(
                "min-h-16 rounded-boton-m border-[1.5px] px-3 text-boton-m font-bold",
                medio === m.valor ? "border-tinta bg-tinta text-tarjeta" : "border-borde bg-tarjeta text-tinta hover:bg-hover",
              )}
            >
              {m.texto}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Fecha del pago" type="date" error={errors.fecha?.message} {...register("fecha")} />
        {medio === "cheque" && <Campo etiqueta="Fecha de cobro del cheque" type="date" error={errors.chequeCobro?.message} {...register("chequeCobro")} />}
      </div>
      <FileUpload etiqueta="Foto del comprobante (opcional)" modo="factura" onArchivo={setComprobante} />
      {esDuenio && facturas.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-cuerpo font-bold">¿A qué factura?</legend>
          <div className="flex flex-col gap-2">
            {[{ id: "", texto: "Automático: a la más vieja" }, ...facturas.map((f) => ({ id: f.id, texto: `N° ${f.numero} del ${dia(f.fecha)} · debe ${formatearDinero(f.saldo)}` }))].map((o) => (
              <button
                key={o.id || "auto"}
                type="button"
                aria-pressed={facturaId === o.id}
                onClick={() => setValue("facturaId", o.id)}
                className={cn(
                  "min-h-14 rounded-boton-m border-[1.5px] px-4 text-left text-boton-s font-bold",
                  facturaId === o.id ? "border-tinta bg-tinta text-tarjeta" : "border-borde bg-tarjeta text-tinta hover:bg-hover",
                )}
              >
                {o.texto}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <Button type="submit" tamanio="L" ancho procesando={isSubmitting} disabled={!listo}>
        {error === frase("sin_conexion") ? "Reintentar" : "Guardar pago"}
      </Button>
      <ConfirmDialog
        abierto={aFavor !== null}
        titulo="El pago es más de lo que debe"
        mensaje={aFavor ? `Debe ${formatearDinero(Math.max(deuda ?? 0, 0))}. Van a quedar ${formatearDinero(aFavor.sobra)} de saldo a favor.` : ""}
        textoConfirmar="Guardar igual"
        onCancelar={() => setAFavor(null)}
        onConfirmar={() => {
          const d = aFavor?.datos;
          setAFavor(null);
          if (d) void enviar(d);
        }}
      />
    </form>
    </>
  );
}
