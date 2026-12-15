"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { cn } from "@/lib/cn";
import { mensajeDeError } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { esquemaTandaNueva, type DatosTandaNueva } from "@/lib/tandas";

/** Armar tanda nueva (§9.17): tipo, a dónde va y cuándo vuelve; después se escanean los tubos. */
export function FormTanda() {
  const router = useRouter();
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
  } = useForm<DatosTandaNueva>({
    resolver: zodResolver(esquemaTandaNueva),
    defaultValues: { tipo: "recarga", destino: "", vueltaEstimada: "" },
  });
  const tipo = useWatch({ control, name: "tipo" });

  async function guardar(d: DatosTandaNueva) {
    setError(null);
    try {
      const { data, error: e } = await supabaseNavegador().rpc("armar_tanda", {
        p_tipo: d.tipo,
        p_destino: d.destino || undefined,
        p_vuelta_estimada: d.vueltaEstimada || undefined,
      });
      if (e) throw e;
      router.replace(`/tandas/${String(data)}/escanear?modo=ida`);
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }

  return (
    <form method="post" onSubmit={handleSubmit(guardar)} noValidate className="flex flex-col gap-5">
      {error && (
        <div role="alert">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-cuerpo font-bold">¿A dónde van?</legend>
        {/* Un renglón por opción: si no entran las dos a lo ancho, van una abajo de la otra. */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11.5rem),1fr))] gap-2.5">
          {(
            [
              ["recarga", "A recargar"],
              ["prueba", "A prueba hidráulica"],
            ] as const
          ).map(([valor, texto]) => (
            <button
              key={valor}
              type="button"
              aria-pressed={tipo === valor}
              onClick={() => setValue("tipo", valor)}
              className={cn(
                "min-h-14 rounded-boton-m border-[1.5px] px-3 text-boton-s font-bold",
                tipo === valor ? "border-marca-oscuro bg-marca-oscuro text-blanco" : "border-borde bg-tarjeta text-tinta hover:bg-hover",
              )}
            >
              {texto}
            </button>
          ))}
        </div>
      </fieldset>
      <Campo etiqueta="Proveedor o lugar (opcional)" autoComplete="off" error={errors.destino?.message} {...register("destino")} />
      <Campo etiqueta="¿Cuándo vuelve, más o menos? (opcional)" type="date" error={errors.vueltaEstimada?.message} {...register("vueltaEstimada")} />
      <Button type="submit" tamanio="L" ancho procesando={isSubmitting} disabled={!listo}>
        Armar y escanear los tubos
      </Button>
    </form>
  );
}
