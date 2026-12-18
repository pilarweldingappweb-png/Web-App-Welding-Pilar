"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { useAvisoSinGuardar } from "@/components/ui/AvisoSinGuardar";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { ActionBar } from "@/components/ui/ActionBar";
import { AlertRow } from "@/components/ui/AlertRow";
import { ProgressSteps } from "@/components/ui/ProgressSteps";
import { cn } from "@/lib/cn";
import { Button, claseOpcion } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FileUpload } from "@/components/ui/FileUpload";
import { LinkTextButton } from "@/components/ui/LinkText";
import { useToast } from "@/components/ui/Toast";
import { subirArchivo } from "@/lib/archivos";
import { formatearDinero } from "@/lib/dinero";
import { mensajeDeError, frase } from "@/lib/errores";
import { MEDIOS, TEXTO_MEDIO, esquemaPago, leerMonto, type DatosPago } from "@/lib/esquemas-cuenta";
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

const TITULOS = ["¿Cuánto te pagó?", "¿Cómo te pagó?", "¿Tenés el comprobante?", "Revisá el pago"];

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
    trigger,
    control,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<DatosPago>({
    resolver: zodResolver(esquemaPago),
    defaultValues: { importe: "", medio: "efectivo", fecha: hoy, chequeCobro: "", facturaId: "", notas: "" },
  });
  const { dialogo, liberar } = useAvisoSinGuardar((isDirty || comprobante !== null) && !isSubmitting, "¿Salís sin guardar el pago?");
  const medio = useWatch({ control, name: "medio" });
  const facturaId = useWatch({ control, name: "facturaId" });
  const importe = useWatch({ control, name: "importe" });
  const fecha = useWatch({ control, name: "fecha" });
  const chequeCobro = useWatch({ control, name: "chequeCobro" });
  // Benchmarking UX 2.5 (GOV.UK): una pregunta por pantalla, en la misma ruta. Mismos datos y validaciones.
  const [paso, setPaso] = useState(1);
  const [sinComprobante, setSinComprobante] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const primeraVez = useRef(true);
  useEffect(() => {
    // Al cambiar de paso, el foco va al título (el lector de pantalla lo lee y el teclado arranca de ahí).
    if (primeraVez.current) {
      primeraVez.current = false;
      return;
    }
    titulo.current?.focus();
  }, [paso]);

  async function seguir() {
    setError(null);
    const campos: (keyof DatosPago)[] = paso === 1 ? ["importe"] : paso === 2 ? ["medio", "fecha", "chequeCobro"] : [];
    if (campos.length && !(await trigger(campos))) return;
    setPaso((p) => Math.min(p + 1, 4));
  }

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
        p_notas: d.notas || undefined,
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
    <form
      method="post"
      noValidate
      className="flex flex-1 flex-col gap-5"
      onSubmit={(e) => {
        // Enter en un paso que no es el último: sigue al próximo, no guarda.
        if (paso < 4) {
          e.preventDefault();
          void seguir();
          return;
        }
        void handleSubmit(guardar)(e);
      }}
    >
      <div className="flex flex-col gap-3">
        <ProgressSteps paso={paso} total={4} />
        <h2 ref={titulo} tabIndex={-1} className="text-display">
          {TITULOS[paso - 1]}
        </h2>
      </div>
      {error && (
        <div role="alert">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}

      {/* Los pasos que no se ven quedan montados (ocultos) para no perder lo cargado. */}
      <div hidden={paso !== 1}>
        <Campo etiqueta="Importe" inputMode="decimal" placeholder="60.000" autoComplete="off" error={errors.importe?.message} className="[&_input]:cifra [&_input]:text-h2" {...register("importe")} />
      </div>

      <div hidden={paso !== 2} className="flex flex-col gap-5">
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">Medio de pago</legend>
          <div className="grid grid-cols-2 gap-2.5">
            {MEDIOS.map((m) => (
              <button
                key={m.valor}
                type="button"
                aria-pressed={medio === m.valor}
                onClick={() => setValue("medio", m.valor, { shouldValidate: false, shouldDirty: true })}
                className={claseOpcion(medio === m.valor)}
              >
                {m.texto}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-3">
          <Campo etiqueta="Fecha del pago" type="date" error={errors.fecha?.message} {...register("fecha")} />
          {medio === "cheque" && <Campo etiqueta="Fecha de cobro del cheque" type="date" error={errors.chequeCobro?.message} {...register("chequeCobro")} />}
        </div>
      </div>

      <div hidden={paso !== 3} className="flex flex-col gap-3">
        <FileUpload
          etiqueta="Foto o archivo del comprobante"
          modo="factura"
          onArchivo={(a) => {
            setComprobante(a);
            if (a) setSinComprobante(false);
          }}
        />
        {!comprobante && (
          <Button
            variante="outline"
            tamanio="M"
            ancho
            onClick={() => {
              setSinComprobante(true);
              setPaso(4);
            }}
          >
            No tengo comprobante
          </Button>
        )}
      </div>

      {paso === 4 && (
        <div className="flex flex-col gap-4">
          <dl className="flex flex-col divide-y divide-divisor rounded-tarjeta border border-divisor bg-tarjeta">
            {(
              [
                ["Importe", leerMonto(importe) !== null ? formatearDinero(leerMonto(importe)!) : importe, 1],
                ["Medio", `${TEXTO_MEDIO[medio]} · ${dia(fecha)}${medio === "cheque" && chequeCobro ? ` · se cobra el ${dia(chequeCobro)}` : ""}`, 2],
                ["Comprobante", comprobante ? comprobante.name : sinComprobante ? "No tiene" : "Sin comprobante", 3],
              ] as const
            ).map(([dt, dd, p]) => (
              <div key={dt} className="flex min-h-18 items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <dt className="text-secundario text-tinta-media">{dt}</dt>
                  <dd className={cn("font-bold [overflow-wrap:anywhere]", p === 1 ? "cifra text-monto" : "text-cuerpo-l")}>{dd}</dd>
                </div>
                <LinkTextButton onClick={() => setPaso(p)} aria-label={`Cambiar ${dt.toLowerCase()}`}>
                  Cambiar
                </LinkTextButton>
              </div>
            ))}
          </dl>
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
                    className={claseOpcion(facturaId === o.id, "text-left")}
                  >
                    {o.texto}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <Campo etiqueta="Nota (opcional)" maxLength={300} error={errors.notas?.message} ayuda="Algo para acordarte, por ejemplo: pagó por el hijo." {...register("notas")} />
          {!esDuenio && (
            <p className="flex items-start gap-3 rounded-tarjeta bg-info-bg px-4 py-3.5 text-cuerpo text-info-texto">
              <Info aria-hidden className="mt-0.5 size-5.5 shrink-0" />
              <span>
                Lo cargás vos. <strong>Lo confirma {duenio ?? "el dueño"}</strong> y recién ahí se descuenta de lo que debe.
              </span>
            </p>
          )}
        </div>
      )}

      {/* Taller claro: la acción del paso queda fija abajo (ActionBar). */}
      <ActionBar>
          {paso < 4 ? (
            (paso !== 3 || comprobante) && (
              <Button type="submit" tamanio="L" ancho disabled={!listo}>
                Seguir
              </Button>
            )
          ) : (
            <Button type="submit" tamanio="L" ancho procesando={isSubmitting} disabled={!listo}>
              {error === frase("sin_conexion") ? "Reintentar" : "Guardar pago"}
            </Button>
          )}
          {paso > 1 && (
            <LinkTextButton className="self-center" onClick={() => setPaso((p) => p - 1)}>
              Volver al paso anterior
            </LinkTextButton>
          )}
      </ActionBar>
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
