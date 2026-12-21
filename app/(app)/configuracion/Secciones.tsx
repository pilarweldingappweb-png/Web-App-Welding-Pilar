"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { ChevronDown } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button, claseOpcion } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { Card } from "@/components/ui/Card";
import { FileUpload } from "@/components/ui/FileUpload";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatearDinero } from "@/lib/dinero";
import { mensajeDeError } from "@/lib/errores";
import {
  TEXTO_CONCEPTO,
  esquemaAlquiler,
  esquemaGas,
  esquemaNegocio,
  esquemaPrecio,
  esquemaUmbrales,
  type DatosAlquiler,
  type DatosNegocio,
  type DatosPrecio,
  type DatosUmbrales,
} from "@/lib/esquemas-config";
import { leerMonto } from "@/lib/esquemas-cuenta";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import type { Database } from "@/lib/supabase/tipos";
import { normalizarTelefono } from "@/lib/telefono";

const dia = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

/** Cada sección tiene su pantalla (QA 14/12): el título es el de la página; acá, la explicación y el formulario. */
function Seccion({ titulo, bajada, children }: { id: string; titulo: string; bajada?: string; children: ReactNode }) {
  return (
    <Card className="flex flex-col gap-4">
      <section aria-label={titulo} className="flex flex-col gap-4">
        {bajada && <p className="text-cuerpo text-tinta-media">{bajada}</p>}
        {children}
      </section>
    </Card>
  );
}

function useGuardar() {
  const router = useRouter();
  const { mostrar } = useToast();
  const [error, setError] = useState<string | null>(null);
  async function guardar(accion: () => Promise<void>, ok: string): Promise<boolean> {
    setError(null);
    try {
      await accion();
      mostrar(ok);
      router.refresh();
      return true;
    } catch (e) {
      setError(mensajeDeError(e));
      return false;
    }
  }
  const aviso = error ? (
    <div role="alert">
      <AlertRow tono="peligro" titulo={error} />
    </div>
  ) : null;
  return { guardar, aviso };
}

async function actualizarConfig(cambios: Database["public"]["Tables"]["negocio_config"]["Update"]) {
  const { error } = await supabaseNavegador().from("negocio_config").update(cambios).eq("id", 1);
  if (error) throw error;
}

// ─── Negocio ─────────────────────────────────────────────────────────────────
export function SeccionNegocio({
  nombre,
  telefono,
  direccion,
  cuit,
  logoUrl,
}: {
  nombre: string;
  telefono: string;
  direccion: string;
  cuit: string;
  logoUrl: string | null;
}) {
  const { guardar, aviso } = useGuardar();
  const [logo, setLogo] = useState<File | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DatosNegocio>({ resolver: zodResolver(esquemaNegocio), defaultValues: { nombre, telefono, direccion, cuit } });

  async function enviar(d: DatosNegocio) {
    let tel: string | null = null;
    if (d.telefono) {
      tel = normalizarTelefono(d.telefono);
      if (!tel) {
        setError("telefono", { message: "Revisá el teléfono. Por ejemplo: 11 5303-8409." });
        return;
      }
    }
    await guardar(async () => {
      const cambios: Database["public"]["Tables"]["negocio_config"]["Update"] = {
        nombre: d.nombre,
        telefono: tel,
        direccion: d.direccion || null,
        cuit: d.cuit ? d.cuit.replace(/^(\d{2})-?(\d{8})-?(\d)$/, "$1-$2-$3") : null,
      };
      if (logo) {
        if (!["image/png", "image/jpeg"].includes(logo.type)) throw new Error("formato_invalido");
        const ext = logo.type === "image/png" ? "png" : "jpg";
        const ruta = `logo-${Date.now()}.${ext}`;
        const { error } = await supabaseNavegador().storage.from("logos").upload(ruta, logo, { contentType: logo.type });
        if (error) throw error;
        cambios.logo_path = ruta;
      }
      await actualizarConfig(cambios);
    }, "Listo: datos del negocio guardados");
  }

  return (
    <Seccion id="cfg-negocio" titulo="Tu negocio" bajada="Salen en el remito y en los mensajes de WhatsApp.">
      <form method="post" onSubmit={handleSubmit(enviar)} noValidate className="flex flex-col gap-4">
        {aviso}
        {/* defaultValue también en el HTML del servidor: el nombre no aparece vacío mientras carga la página. */}
        <Campo etiqueta="Nombre del negocio" autoComplete="organization" defaultValue={nombre} error={errors.nombre?.message} {...register("nombre")} />
        <Campo etiqueta="Teléfono (WhatsApp)" type="tel" inputMode="tel" autoComplete="tel" placeholder="11 5303-8409" defaultValue={telefono} error={errors.telefono?.message} {...register("telefono")} />
        <Campo
          etiqueta="Dirección (opcional)"
          autoComplete="street-address"
          placeholder="Ruta 8 km 52, Pilar"
          defaultValue={direccion}
          error={errors.direccion?.message}
          {...register("direccion")}
        />
        <Campo etiqueta="CUIT (opcional)" inputMode="numeric" autoComplete="off" placeholder="30-71234567-8" defaultValue={cuit} error={errors.cuit?.message} {...register("cuit")} />
        <div className="flex flex-col gap-2">
          <p className="text-cuerpo font-bold">Logo</p>
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- logo público de Storage
            <img src={logoUrl} alt="Logo actual" className="h-16 w-auto self-start rounded-boton-s border border-borde bg-tarjeta object-contain p-1" />
          ) : (
            <p className="text-secundario text-tinta-media">Todavía no cargaste el logo.</p>
          )}
          <FileUpload etiqueta="PNG o JPG" modo="imagen" textoBoton={logoUrl ? "Cambiar logo" : "Elegir logo"} onArchivo={setLogo} />
        </div>
        <Button type="submit" variante="dark" tamanio="M" procesando={isSubmitting} className="self-start">
          Guardar
        </Button>
      </form>
    </Seccion>
  );
}

// ─── Precios ─────────────────────────────────────────────────────────────────
type Precio = { id: string; concepto: "alquiler_mes" | "acarreo"; precio: number; desde: string };

export function SeccionPrecios({ precios, hoy }: { precios: Precio[]; hoy: string }) {
  const { guardar, aviso } = useGuardar();
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<DatosPrecio>({ resolver: zodResolver(esquemaPrecio), defaultValues: { concepto: "alquiler_mes", precio: "", desde: hoy } });
  const [concepto, setConcepto] = useState<DatosPrecio["concepto"]>("alquiler_mes");
  const vigente = (c: Precio["concepto"]) => precios.find((p) => p.concepto === c && p.desde <= hoy);

  async function enviar(d: DatosPrecio) {
    const ok = await guardar(async () => {
      const { error } = await supabaseNavegador().from("tarifas").insert({ concepto: d.concepto, precio: leerMonto(d.precio)!, vigente_desde: d.desde });
      if (error) throw error;
    }, `Listo: ${TEXTO_CONCEPTO[d.concepto].toLowerCase()} a ${formatearDinero(leerMonto(d.precio)!)} desde el ${dia(d.desde)}`);
    if (ok) reset({ concepto: d.concepto, precio: "", desde: hoy });
  }

  return (
    <Seccion id="cfg-precios" titulo="Precios" bajada="Un precio nuevo vale desde la fecha que pongas. Lo ya cobrado no cambia. No incluye el gas.">
      <div className="grid grid-cols-2 gap-2.5">
        {(["alquiler_mes", "acarreo"] as const).map((c) => (
          <div key={c} className="rounded-boton-m border border-divisor p-3">
            <p className="text-secundario text-tinta-media">{TEXTO_CONCEPTO[c]}</p>
            <p className="cifra text-h2">{vigente(c) ? formatearDinero(vigente(c)!.precio) : "Sin precio"}</p>
          </div>
        ))}
      </div>
      <form method="post" onSubmit={handleSubmit(enviar)} noValidate className="flex flex-col gap-4">
        {aviso}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-cuerpo font-bold">¿Qué precio cambiás?</legend>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-2.5">
            {(["alquiler_mes", "acarreo"] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={concepto === c}
                onClick={() => {
                  setConcepto(c);
                  setValue("concepto", c);
                }}
                className={claseOpcion(concepto === c)}
              >
                {TEXTO_CONCEPTO[c]}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-3">
          <Campo etiqueta="Precio nuevo" inputMode="decimal" placeholder="22.680" error={errors.precio?.message} {...register("precio")} />
          <Campo etiqueta="Vale desde" type="date" error={errors.desde?.message} {...register("desde")} />
        </div>
        <Button type="submit" variante="dark" tamanio="M" procesando={isSubmitting} className="self-start">
          Guardar precio
        </Button>
      </form>
      {/* Fila con flecha, como el resto de la app (no el triángulo del navegador; QA 14/12). */}
      <details className="group rounded-boton-m border border-divisor">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-cuerpo font-bold hover:bg-hover [&::-webkit-details-marker]:hidden">
          Precios anteriores
          <ChevronDown aria-hidden className="size-5 shrink-0 transition-transform group-open:rotate-180" />
        </summary>
        <ul className="flex flex-col divide-y divide-divisor px-4 pb-2" aria-label="Historial de precios">
          {precios.map((p) => (
            <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-cuerpo">
              <span>
                {TEXTO_CONCEPTO[p.concepto]} · desde {dia(p.desde)}
                {p.desde > hoy && (
                  <>
                    {" "}
                    <StatusBadge estado="info">Todavía no vale</StatusBadge>
                  </>
                )}
              </span>
              <span className="cifra font-bold">{formatearDinero(p.precio)}</span>
            </li>
          ))}
        </ul>
      </details>
    </Seccion>
  );
}

// ─── Alquiler ────────────────────────────────────────────────────────────────
export function SeccionAlquiler({ periodo, sinCargo }: { periodo: number; sinCargo: number }) {
  const { guardar, aviso } = useGuardar();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DatosAlquiler>({ resolver: zodResolver(esquemaAlquiler), defaultValues: { periodo: String(periodo), sinCargo: String(sinCargo) } });
  return (
    <Seccion id="cfg-alquiler" titulo="Alquiler" bajada="Se cobra un mes cada vez que el tubo cumple estos días en el cliente.">
      <form
        method="post"
        onSubmit={handleSubmit((d) => guardar(() => actualizarConfig({ periodo_alquiler_dias: Number(d.periodo), periodos_sin_cargo: Number(d.sinCargo) }), "Listo: alquiler guardado"))}
        noValidate
        className="flex flex-col gap-4"
      >
        {aviso}
        <div className="flex flex-col gap-4">
          <Campo etiqueta="Cada cuántos días se cobra un mes de alquiler" inputMode="numeric" error={errors.periodo?.message} {...register("periodo")} />
          <Campo etiqueta="Meses sin cobrar al entregar" inputMode="numeric" error={errors.sinCargo?.message} ayuda="Al principio de cada entrega." {...register("sinCargo")} />
        </div>
        <Button type="submit" variante="dark" tamanio="M" procesando={isSubmitting} className="self-start">
          Guardar
        </Button>
      </form>
    </Seccion>
  );
}

// ─── Gases ───────────────────────────────────────────────────────────────────
export function SeccionGases({ gases }: { gases: { id: string; nombre: string; activo: boolean }[] }) {
  const { guardar, aviso } = useGuardar();
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [procesando, setProcesando] = useState<string | null>(null);

  async function agregar() {
    const r = esquemaGas.safeParse({ nombre });
    if (!r.success) return setError(r.error.issues[0]?.message ?? "Revisá el nombre.");
    setError(null);
    setProcesando("nuevo");
    const ok = await guardar(async () => {
      const { error: e } = await supabaseNavegador().from("tipos_gas").insert({ nombre: r.data.nombre });
      if (e) throw e;
    }, `Listo: ${r.data.nombre} agregado`);
    if (ok) setNombre("");
    setProcesando(null);
  }

  async function cambiar(id: string, activo: boolean, n: string) {
    setProcesando(id);
    await guardar(async () => {
      const { error: e } = await supabaseNavegador().from("tipos_gas").update({ activo }).eq("id", id);
      if (e) throw e;
    }, activo ? `Listo: ${n} vuelve a aparecer` : `Listo: ${n} ya no aparece para tubos nuevos`);
    setProcesando(null);
  }

  return (
    <Seccion id="cfg-gases" titulo="Tipos de gas" bajada="Los que no usás más se ocultan; los tubos que ya los tienen no cambian.">
      {aviso}
      <ul className="flex flex-col divide-y divide-divisor" aria-label="Tipos de gas">
        {gases.map((g) => (
          <li key={g.id} className="flex items-center justify-between gap-3 py-1.5">
            <span className={cn("text-cuerpo-l font-bold", !g.activo && "text-tinta-suave line-through")}>{g.nombre}</span>
            <button
              type="button"
              disabled={procesando !== null}
              onClick={() => void cambiar(g.id, !g.activo, g.nombre)}
              className="min-h-12 px-2 text-cuerpo font-bold underline decoration-2 underline-offset-4 hover:decoration-4 active:opacity-70 disabled:opacity-60"
            >
              {g.activo ? "Ocultar" : "Volver a usar"}
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-end gap-3">
        <Campo etiqueta="Gas nuevo" value={nombre} onChange={(e) => setNombre(e.target.value)} error={error ?? undefined} className="min-w-0 flex-[1_1_12rem]" />
        <Button tamanio="M" variante="outline" procesando={procesando === "nuevo"} onClick={() => void agregar()}>
          Agregar
        </Button>
      </div>
    </Seccion>
  );
}

// ─── Avisos ──────────────────────────────────────────────────────────────────
export function SeccionAvisos(p: { avisoPh: number; entregaPh: number; parado: number; sinMovimiento: number; venceFactura: number; bloquearPh: boolean }) {
  const { guardar, aviso } = useGuardar();
  const [bloquear, setBloquear] = useState(p.bloquearPh);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DatosUmbrales>({
    resolver: zodResolver(esquemaUmbrales),
    defaultValues: { avisoPh: String(p.avisoPh), entregaPh: String(p.entregaPh), parado: String(p.parado), sinMovimiento: String(p.sinMovimiento), venceFactura: String(p.venceFactura), bloquearPh: p.bloquearPh },
  });
  return (
    <Seccion id="cfg-avisos" titulo="Avisos" bajada="Cuándo te avisa la app.">
      <form
        method="post"
        onSubmit={handleSubmit((d) =>
          guardar(
            () =>
              actualizarConfig({
                aviso_ph_dias: Number(d.avisoPh),
                dias_ph_entrega: Number(d.entregaPh),
                umbral_parado_dias: Number(d.parado),
                umbral_sin_movimiento_dias: Number(d.sinMovimiento),
                dias_vencimiento_factura: Number(d.venceFactura),
                bloquear_entrega_ph_vencida: bloquear,
              }),
            "Listo: avisos guardados",
          ),
        )}
        noValidate
        className="flex flex-col gap-4"
      >
        {aviso}
        <Campo etiqueta="Prueba hidráulica: avisar con días de anticipación" inputMode="numeric" error={errors.avisoPh?.message} {...register("avisoPh")} />
        <Campo
          etiqueta="Días antes del vencimiento para dejar de entregar"
          ayuda="Si la prueba vence dentro de estos días, para entregarlo o cargarlo al camión la app pide confirmar."
          inputMode="numeric"
          error={errors.entregaPh?.message}
          {...register("entregaPh")}
        />
        <Campo etiqueta="Tubo parado en un cliente: días" inputMode="numeric" error={errors.parado?.message} {...register("parado")} />
        <Campo etiqueta="Tubo sin movimientos: días" inputMode="numeric" error={errors.sinMovimiento?.message} {...register("sinMovimiento")} />
        <Campo
          etiqueta="Las facturas vencen a los: días"
          ayuda="Para las facturas que cargás sin fecha de vencimiento. Con 0, no vencen solas."
          inputMode="numeric"
          error={errors.venceFactura?.message}
          {...register("venceFactura")}
        />
        <label className="flex min-h-12 items-center gap-3 text-cuerpo font-bold">
          <input type="checkbox" checked={bloquear} onChange={(e) => setBloquear(e.target.checked)} className="size-6 shrink-0 accent-accion" />
          No dejar entregar tubos con la prueba vencida
        </label>
        <Button type="submit" variante="dark" tamanio="M" procesando={isSubmitting} className="self-start">
          Guardar
        </Button>
      </form>
    </Seccion>
  );
}
