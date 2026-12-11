"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertRow } from "@/components/ui/AlertRow";
import { BackLink } from "@/components/ui/LinkText";
import { Button } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { mensajeDeError, frase } from "@/lib/errores";
import { esquemaCliente, formatearCuit, type DatosCliente } from "@/lib/esquemas-cliente";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { normalizarTelefono } from "@/lib/telefono";

export function FormCliente({ volver }: { volver: string | null }) {
  const router = useRouter();
  const { mostrar } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setListo(true), []);
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<DatosCliente>({
    resolver: zodResolver(esquemaCliente),
    defaultValues: { nombre: "", direccion: "", telefono: "", contacto: "", razonSocial: "", cuit: "", pagaAlquiler: false },
  });
  const paga = useWatch({ control, name: "pagaAlquiler" });

  async function guardar(d: DatosCliente) {
    setError(null);
    try {
      const { data, error: e } = await supabaseNavegador()
        .from("clientes")
        .insert({
          nombre: d.nombre,
          direccion: d.direccion || null,
          telefono_e164: d.telefono ? normalizarTelefono(d.telefono) : null,
          contacto: d.contacto || null,
          razon_social: d.razonSocial || null,
          cuit: d.cuit ? formatearCuit(d.cuit) : null,
          paga_alquiler: d.pagaAlquiler,
        })
        .select("id")
        .single();
      if (e) throw e;
      mostrar(`Listo: ${d.nombre} cargado`);
      if (volver && volver !== "/clientes") router.replace(`${volver}${volver.includes("?") ? "&" : "?"}cliente=${data.id}`);
      else router.replace(`/clientes/${data.id}`);
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }

  return (
    <form method="post" onSubmit={handleSubmit(guardar)} noValidate className="flex flex-col gap-5">
      {volver && <BackLink href={volver} texto="Volver" className="-order-1" />}
      {error && (
        <div role="alert">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}
      <Campo etiqueta="Nombre" autoComplete="off" autoCapitalize="words" error={errors.nombre?.message} {...register("nombre")} />
      <Campo etiqueta="Dirección" autoComplete="off" error={errors.direccion?.message} {...register("direccion")} />
      <Campo etiqueta="Teléfono (WhatsApp)" type="tel" inputMode="tel" placeholder="11 5303-8409" error={errors.telefono?.message} {...register("telefono")} />
      <Campo etiqueta="Persona de contacto" autoComplete="off" error={errors.contacto?.message} {...register("contacto")} />
      <Campo etiqueta="Razón social" autoComplete="off" error={errors.razonSocial?.message} {...register("razonSocial")} />
      <Campo etiqueta="CUIT" inputMode="numeric" placeholder="30-71234567-8" error={errors.cuit?.message} {...register("cuit")} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-cuerpo font-bold">¿Paga alquiler?</legend>
        <div className="grid grid-cols-2 gap-2.5">
          {([false, true] as const).map((v) => (
            <button
              key={String(v)}
              type="button"
              aria-pressed={paga === v}
              onClick={() => setValue("pagaAlquiler", v)}
              className={cn(
                "min-h-14 rounded-boton-m border-[1.5px] px-3 text-boton-s font-bold",
                paga === v ? "border-tinta bg-tinta text-tarjeta" : "border-borde bg-tarjeta text-tinta hover:bg-hover",
              )}
            >
              {v ? "Sí, paga alquiler" : "No, solo acarreo"}
            </button>
          ))}
        </div>
      </fieldset>
      <Button type="submit" tamanio="L" ancho procesando={isSubmitting} disabled={!listo}>
        {error === frase("sin_conexion") ? "Reintentar" : "Guardar cliente"}
      </Button>
    </form>
  );
}
