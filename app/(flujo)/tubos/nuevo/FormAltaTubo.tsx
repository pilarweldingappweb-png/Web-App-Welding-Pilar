"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button, claseOpcion } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { useToast } from "@/components/ui/Toast";
import { codigoDeError, detalleDeError, mensajeDeError, frase } from "@/lib/errores";
import { esquemaAltaTubo, vencePrueba, type DatosAltaTubo } from "@/lib/esquemas-tubo";
import { supabaseNavegador } from "@/lib/supabase/navegador";

type Props = { gases: { id: string; nombre: string }[]; codigoInicial: string; numeroInicial: string; censo: boolean };

const CLAVE_ANTERIOR = "censo-tubo-anterior";
const esquemaAnterior = z.object({
  gasId: z.string().min(1),
  capacidad: z.string(),
  material: z.string(),
  anio: z.string(),
  phUltima: z.string(),
  estado: esquemaAltaTubo.shape.estado,
});

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** Alta en modo censo (§2, pruebas 2.8–2.10): guarda y vuelve directo a la cámara. */
export function FormAltaTubo({ gases, codigoInicial, numeroInicial, censo }: Props) {
  const router = useRouter();
  const { mostrar } = useToast();
  // Clave de idempotencia: un doble toque o un reintento no cargan dos tubos.
  const [clave, setClave] = useState(() => crypto.randomUUID());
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
  } = useForm<DatosAltaTubo>({
    resolver: zodResolver(esquemaAltaTubo),
    defaultValues: {
      codigo: codigoInicial,
      numeroGrabado: numeroInicial,
      gasId: "",
      capacidad: "",
      material: "",
      anio: "",
      phUltima: "",
      estado: "galpon_lleno",
    },
  });
  // Censo: los tubos suelen venir en tanda del mismo gas y la misma prueba. Se arranca con los datos del anterior (QA 18/12).
  const [comoElAnterior, setComoElAnterior] = useState(false);
  useEffect(() => {
    if (!censo) return;
    try {
      const anterior = esquemaAnterior.safeParse(JSON.parse(sessionStorage.getItem(CLAVE_ANTERIOR) ?? "null"));
      if (!anterior.success || !gases.some((g) => g.id === anterior.data.gasId)) return;
      const a = anterior.data;
      setValue("gasId", a.gasId);
      setValue("capacidad", a.capacidad);
      setValue("material", a.material);
      setValue("anio", a.anio);
      setValue("phUltima", a.phUltima);
      setValue("estado", a.estado);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setComoElAnterior(true);
    } catch {
      // Sin datos guardados: se arranca vacío.
    }
  }, [censo, gases, setValue]);
  const gasId = useWatch({ control, name: "gasId" });
  const estado = useWatch({ control, name: "estado" });
  const vence = vencePrueba(useWatch({ control, name: "phUltima" }));

  async function guardar(d: DatosAltaTubo) {
    setError(null);
    try {
      const { data: id, error: e } = await supabaseNavegador().rpc("alta_tubo", {
        p_codigo: d.codigo,
        p_gas: d.gasId,
        p_numero_grabado: d.numeroGrabado || undefined,
        p_capacidad: d.capacidad || undefined,
        p_material: d.material || undefined,
        p_anio: d.anio ? Number(d.anio) : undefined,
        p_ph_ultima: d.phUltima || undefined,
        p_estado: d.estado,
        p_idempotency: clave,
      });
      if (e) {
        if (codigoDeError(e) === "duplicado") {
          setClave(crypto.randomUUID());
          setError(`Ya hay un tubo con el código ${detalleDeError(e) ?? d.codigo.toUpperCase()}. No se cargó dos veces.`);
          return;
        }
        throw e;
      }
      setClave(crypto.randomUUID());
      if (censo) {
        const { gasId: g, capacidad, material, anio, phUltima, estado: e2 } = d;
        sessionStorage.setItem(CLAVE_ANTERIOR, JSON.stringify({ gasId: g, capacidad, material, anio, phUltima, estado: e2 }));
      }
      const venceTexto = vence ? ` La prueba vence en ${MESES[vence.getUTCMonth()]} de ${vence.getUTCFullYear()}.` : "";
      mostrar(`Listo: ${d.codigo.toUpperCase()} cargado.${venceTexto}`);
      router.replace(censo ? "/escanear?censo=1" : `/tubos/${String(id)}/accion`);
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }

  return (
    <form method="post" onSubmit={handleSubmit(guardar)} noValidate className="flex flex-col gap-5">
      {comoElAnterior && <p className="text-secundario text-tinta-media">Gas, prueba y datos como el tubo anterior. Cambiá lo que no sea igual.</p>}
      {error && (
        <div role="alert">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}
      <Campo etiqueta="Código de la etiqueta" autoCapitalize="characters" autoComplete="off" className="[&_input]:codigo" error={errors.codigo?.message} {...register("codigo")} />
      <Campo
        etiqueta="Número grabado en la chapita"
        inputMode="numeric"
        autoComplete="off"
        ayuda="Sirve para encontrarlo si la etiqueta se rompe."
        error={errors.numeroGrabado?.message}
        {...register("numeroGrabado")}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-cuerpo font-bold">Gas</legend>
        <div className="grid grid-cols-2 gap-2.5">
          {gases.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={gasId === g.id}
              onClick={() => setValue("gasId", g.id, { shouldValidate: true })}
              className={claseOpcion(gasId === g.id)}
            >
              {g.nombre}
            </button>
          ))}
        </div>
        {errors.gasId && <p role="alert" className="text-secundario font-bold text-peligro-texto">Elegí el gas.</p>}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Capacidad" placeholder="6 m³" autoComplete="off" error={errors.capacidad?.message} {...register("capacidad")} />
        <Campo etiqueta="Año" inputMode="numeric" placeholder="2015" autoComplete="off" error={errors.anio?.message} {...register("anio")} />
      </div>
      <Campo etiqueta="Material" placeholder="Acero" autoComplete="off" error={errors.material?.message} {...register("material")} />
      <Campo
        etiqueta="Fecha de la última prueba hidráulica"
        type="date"
        error={errors.phUltima?.message}
        ayuda={vence ? `Vence en ${MESES[vence.getUTCMonth()]} de ${vence.getUTCFullYear()} (5 años).` : "Vence 5 años después."}
        {...register("phUltima")}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-cuerpo font-bold">¿Cómo está ahora?</legend>
        {/* Un renglón por opción: si no entran las dos a lo ancho, van una abajo de la otra. */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11.5rem),1fr))] gap-2.5">
          {(
            [
              ["galpon_lleno", "Lleno, en el galpón"],
              ["galpon_vacio", "Vacío, en el galpón"],
            ] as const
          ).map(([valor, texto]) => (
            <button
              key={valor}
              type="button"
              aria-pressed={estado === valor}
              onClick={() => setValue("estado", valor)}
              className={claseOpcion(estado === valor)}
            >
              {texto}
            </button>
          ))}
        </div>
      </fieldset>

      <Button type="submit" tamanio="L" ancho procesando={isSubmitting} disabled={!listo}>
        {error === frase("sin_conexion") ? "Reintentar" : censo ? "Guardar y escanear otro" : "Guardar tubo"}
      </Button>
    </form>
  );
}
