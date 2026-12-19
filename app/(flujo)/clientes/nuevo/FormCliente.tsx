"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { useAvisoSinGuardar } from "@/components/ui/AvisoSinGuardar";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, Contact } from "lucide-react";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button, claseOpcion } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { ResumenErrores } from "@/components/ui/ResumenErrores";
import { Selector } from "@/components/ui/Selector";
import { useToast } from "@/components/ui/Toast";
import { mensajeDeError, frase } from "@/lib/errores";
import { leerPrecio } from "@/lib/dinero";
import { esquemaCliente, formatearCuit, type DatosCliente } from "@/lib/esquemas-cliente";
import { CONDICIONES_IVA, coordenadasDeMaps, esLinkCortoDeMaps } from "@/lib/importar-clientes";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { normalizarTelefono } from "@/lib/telefono";
import { UbicacionCliente, type Ubicacion } from "./UbicacionCliente";

/** Contact Picker API (Chrome en Android). En iPhone y en la compu no existe y el botón no aparece. */
type Contacto = { name?: string[]; tel?: string[] };
type SelectorContactos = {
  select: (props: ("name" | "tel")[], opciones?: { multiple?: boolean }) => Promise<Contacto[]>;
};
function selectorContactos(): SelectorContactos | null {
  if (typeof navigator === "undefined" || !("contacts" in navigator) || !("ContactsManager" in window)) return null;
  return (navigator as Navigator & { contacts: SelectorContactos }).contacts;
}

/**
 * Cliente nuevo. `rapido`: desde la entrega ("¿Dónde lo dejás?" → "Cliente nuevo") pide solo nombre y teléfono;
 * la ubicación y la dirección salen del GPS de esa primera entrega y el resto se completa después en la ficha (Tarea 5).
 */
/** Datos de un cliente que ya existe ("Editar" desde su ficha). */
export type ClienteEditar = {
  id: string;
  nombre: string;
  direccion: string | null;
  telefono: string | null;
  contacto: string | null;
  razonSocial: string | null;
  cuit: string | null;
  email: string | null;
  localidad: string | null;
  condicionIva: string | null;
  notas: string | null;
  lat: number | null;
  lng: number | null;
};

export function FormCliente({
  volver,
  rapido = false,
  cliente = null,
  completar = null,
}: {
  volver: string | null;
  rapido?: boolean;
  cliente?: ClienteEditar | null;
  /** "Completar datos de a uno": al guardar abre el siguiente cliente al que le falta algo (o vuelve a la lista). */
  completar?: { siguiente: string | null } | null;
}) {
  const router = useRouter();
  const { mostrar } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [ubicacion, setUbicacion] = useState<Ubicacion>(cliente?.lat != null && cliente.lng != null ? { lat: cliente.lat, lng: cliente.lng } : null);
  const [listo, setListo] = useState(false);
  const [contactos, setContactos] = useState<SelectorContactos | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setListo(true);
    setContactos(selectorContactos());
  }, []);
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting, isDirty, submitCount },
  } = useForm<DatosCliente>({
    resolver: zodResolver(esquemaCliente),
    defaultValues: {
      nombre: cliente?.nombre ?? "",
      direccion: cliente?.direccion ?? "",
      telefono: cliente?.telefono ?? "",
      contacto: cliente?.contacto ?? "",
      razonSocial: cliente?.razonSocial ?? "",
      cuit: cliente?.cuit ?? "",
      pagaAlquiler: false,
      email: cliente?.email ?? "",
      localidad: cliente?.localidad ?? "",
      condicionIva: cliente?.condicionIva ?? "",
      precioAlquiler: "",
      maps: "",
      notas: cliente?.notas ?? "",
    },
  });
  const [avisoMaps, setAvisoMaps] = useState<string | null>(null);
  const ubicacionCambio = (ubicacion?.lat ?? null) !== (cliente?.lat ?? null) || (ubicacion?.lng ?? null) !== (cliente?.lng ?? null);
  const { dialogo, liberar } = useAvisoSinGuardar((isDirty || ubicacionCambio) && !isSubmitting);

  /** Link de Google Maps → ubicación del cliente (los links cortos los resuelve el servidor). */
  async function usarLinkMaps(link: string) {
    setAvisoMaps(null);
    const t = link.trim();
    if (!t) return;
    let u = coordenadasDeMaps(t);
    if (!u && esLinkCortoDeMaps(t)) {
      setAvisoMaps("Buscando la ubicación del link…");
      try {
        const r = await fetch(`/api/maps?link=${encodeURIComponent(t)}`);
        const j: unknown = await r.json();
        const ub = typeof j === "object" && j !== null && "ubicacion" in j ? (j as { ubicacion: unknown }).ubicacion : null;
        if (ub && typeof ub === "object" && "lat" in ub && "lng" in ub && typeof ub.lat === "number" && typeof ub.lng === "number") u = { lat: ub.lat, lng: ub.lng };
      } catch {
        // Sin conexión: se avisa abajo.
      }
    }
    if (u) {
      setUbicacion(u);
      setAvisoMaps("Listo: la ubicación quedó marcada en el mapa.");
    } else setAvisoMaps("No pudimos sacar la ubicación de ese link. Marcala en el mapa.");
  }
  const paga = useWatch({ control, name: "pagaAlquiler" });
  const condicionIva = useWatch({ control, name: "condicionIva" });
  // "Más datos" va plegado siempre, también al editar (Ivana 19/12: la pantalla quedaba larguísima); el título dice
  // cuántos datos tiene cargados. Con un error adentro se abre solo.
  const cargados = cliente ? [cliente.contacto, cliente.razonSocial, cliente.cuit, cliente.email, cliente.localidad, cliente.condicionIva, cliente.notas].filter(Boolean).length : 0;
  const errorAdentro = Boolean(errors.contacto || errors.razonSocial || errors.cuit || errors.email || errors.localidad || errors.precioAlquiler || errors.maps || errors.notas);
  const masDatosAbierto = errorAdentro || undefined;
  const direccion = useWatch({ control, name: "direccion" });

  async function elegirContacto() {
    if (!contactos) return;
    try {
      const [c] = await contactos.select(["name", "tel"], { multiple: false });
      if (!c) return;
      const nombre = c.name?.[0]?.trim();
      const tel = c.tel?.find((t) => normalizarTelefono(t)) ?? c.tel?.[0];
      if (nombre) setValue("nombre", nombre, { shouldValidate: true });
      if (tel) setValue("telefono", tel.trim(), { shouldValidate: true });
    } catch {
      // Cerró la lista sin elegir: no pasa nada.
    }
  }

  async function guardar(d: DatosCliente) {
    setError(null);
    const comunes = {
      nombre: d.nombre,
      direccion: d.direccion || null,
      telefono_e164: d.telefono ? normalizarTelefono(d.telefono) : null,
      contacto: d.contacto || null,
      razon_social: d.razonSocial || null,
      cuit: d.cuit ? formatearCuit(d.cuit) : null,
      email: d.email ? d.email.toLowerCase() : null,
      localidad: d.localidad || null,
      condicion_iva: d.condicionIva || null,
      notas: d.notas || null,
    };
    if (cliente) {
      // Editar: el alquiler se cambia desde la ficha ("Cambiar"), que guarda desde cuándo.
      try {
        const { error: e } = await supabaseNavegador()
          .from("clientes")
          .update({ ...comunes, lat: ubicacion?.lat ?? null, lng: ubicacion?.lng ?? null })
          .eq("id", cliente.id);
        if (e) throw e;
        mostrar(`Listo: ${d.nombre} actualizado`);
        await liberar();
        if (completar) router.replace(completar.siguiente ? `/clientes/${completar.siguiente}/editar?completar=1` : "/clientes?filtro=faltan");
        else router.replace(`/clientes/${cliente.id}`);
        router.refresh();
      } catch (e) {
        setError(mensajeDeError(e));
      }
      return;
    }
    if (rapido) {
      // Desde la entrega: lo puede hacer también el empleado, por la función de la base (QA 14/12).
      try {
        const { data: id, error: e } = await supabaseNavegador().rpc("crear_cliente_rapido", {
          p_nombre: d.nombre,
          p_telefono: d.telefono ? (normalizarTelefono(d.telefono) ?? undefined) : undefined,
        });
        if (e) throw e;
        mostrar(`Listo: ${d.nombre} cargado`);
        await liberar();
        const destino = volver ?? "/escanear";
        router.replace(`${destino}${destino.includes("?") ? "&" : "?"}cliente=${String(id)}`);
      } catch (e) {
        setError(mensajeDeError(e));
      }
      return;
    }
    try {
      const { data, error: e } = await supabaseNavegador()
        .from("clientes")
        .insert({
          ...comunes,
          paga_alquiler: d.pagaAlquiler,
          alquiler_mes_propio: d.pagaAlquiler && d.precioAlquiler ? leerPrecio(d.precioAlquiler) : null,
          lat: ubicacion?.lat ?? null,
          lng: ubicacion?.lng ?? null,
        })
        .select("id")
        .single();
      if (e) throw e;
      mostrar(`Listo: ${d.nombre} cargado`);
      await liberar();
      if (volver && volver !== "/clientes") router.replace(`${volver}${volver.includes("?") ? "&" : "?"}cliente=${data.id}`);
      else router.replace(`/clientes/${data.id}`);
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }

  return (
    <>
    {dialogo}
    {/* Compu (19/12): dos columnas, datos a la izquierda y mapa a la derecha; "Más datos" abajo a todo el ancho.
        Entra en una pantalla y no queda media pantalla vacía. Lo rápido (visita) sigue en una columna. */}
    <form
      method="post"
      onSubmit={handleSubmit(guardar)}
      noValidate
      className={rapido ? "flex flex-col gap-5" : "flujo-ancho flex flex-col gap-5 compu:grid compu:max-w-[72rem] compu:grid-cols-2 compu:items-start compu:gap-x-10"}
    >
      {error && (
        <div role="alert" className="compu:col-span-2">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}
      <div className="empty:hidden compu:col-span-2">
        <ResumenErrores
          intento={submitCount}
          errores={Object.entries(errors).flatMap(([campo, e]) => (e?.message ? [{ campo, texto: String(e.message) }] : []))}
        />
      </div>
      <div className="flex flex-col gap-5">
      {contactos && !cliente && (
        <Button type="button" variante="outline" tamanio="M" ancho icono={<Contact aria-hidden />} onClick={() => void elegirContacto()}>
          Elegir de mis contactos
        </Button>
      )}
      <Campo etiqueta="Nombre" autoComplete="off" autoCapitalize="words" error={errors.nombre?.message} {...register("nombre")} />
      <Campo
        etiqueta={rapido ? "Teléfono (WhatsApp, si lo tenés)" : "Teléfono (WhatsApp) (opcional)"}
        type="tel"
        inputMode="tel"
        placeholder="11 5303-8409"
        error={errors.telefono?.message}
        {...register("telefono")}
      />
      {!rapido && <Campo etiqueta="Dirección (opcional)" autoComplete="off" error={errors.direccion?.message} {...register("direccion")} />}
      </div>
      {!rapido && <UbicacionCliente direccion={direccion} valor={ubicacion} onCambio={setUbicacion} />}
      {rapido ? (
        <p className="text-cuerpo text-tinta-media">La ubicación se guarda sola con esta entrega. El resto se completa después desde la ficha.</p>
      ) : (
        <>
          {!cliente && (
            <fieldset className="flex flex-col gap-2 compu:col-span-2">
              <legend className="mb-1.5 text-cuerpo font-bold">¿Paga alquiler?</legend>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-2.5">
                {([false, true] as const).map((v) => (
                  <button
                    key={String(v)}
                    type="button"
                    aria-pressed={paga === v}
                    onClick={() => setValue("pagaAlquiler", v)}
                    className={claseOpcion(paga === v)}
                  >
                    {v ? "Sí, paga alquiler" : "No, solo acarreo"}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {/* Lo que no hace falta para empezar va plegado (QA 14/12): el formulario queda corto. */}
          <details open={masDatosAbierto} className="group rounded-tarjeta border border-divisor bg-tarjeta compu:col-span-2">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-tarjeta px-4 py-2 text-cuerpo-l font-bold hover:bg-hover active:bg-hover [&::-webkit-details-marker]:hidden">
              <span className="flex flex-col">
                Más datos (opcional)
                {cargados > 0 && <span className="text-cuerpo font-normal text-tinta-media">{cargados === 1 ? "1 dato cargado" : `${cargados} datos cargados`}</span>}
              </span>
              <ChevronDown aria-hidden className="size-6 shrink-0 transition-transform group-open:rotate-180" />
            </summary>
            <div className="flex flex-col gap-5 px-4 pt-1 pb-5 compu:grid compu:grid-cols-3 compu:items-start compu:gap-x-6">
              <Campo etiqueta="Persona de contacto (opcional)" autoComplete="off" error={errors.contacto?.message} {...register("contacto")} />
              <Campo etiqueta="Razón social (opcional)" autoComplete="off" error={errors.razonSocial?.message} {...register("razonSocial")} />
              <Campo etiqueta="CUIT (opcional)" inputMode="numeric" placeholder="30-71234567-8" error={errors.cuit?.message} {...register("cuit")} />
              <Selector
                etiqueta="Condición frente al IVA (opcional)"
                opciones={[
                  { valor: "", texto: "Sin elegir" },
                  ...[...CONDICIONES_IVA, ...(condicionIva && !(CONDICIONES_IVA as readonly string[]).includes(condicionIva) ? [condicionIva] : [])].map((c) => ({ valor: c, texto: c })),
                ]}
                {...register("condicionIva")}
              />
              <Campo etiqueta="Email (opcional)" type="email" inputMode="email" autoComplete="off" error={errors.email?.message} {...register("email")} />
              <Campo etiqueta="Localidad (opcional)" autoComplete="off" error={errors.localidad?.message} {...register("localidad")} />
              <Campo
                etiqueta="Link de Google Maps (opcional)"
                inputMode="url"
                autoComplete="off"
                placeholder="https://maps.app.goo.gl/…"
                ayuda={avisoMaps ?? "Pegá el link de Compartir de Google Maps y la ubicación se marca sola."}
                error={errors.maps?.message}
                {...register("maps", { onBlur: (e: { target: { value: string } }) => void usarLinkMaps(e.target.value) })}
              />
              {!cliente && paga && (
                <Campo
                  etiqueta="Precio de alquiler propio (opcional)"
                  inputMode="decimal"
                  placeholder="Si paga distinto que el resto, por mes"
                  error={errors.precioAlquiler?.message}
                  {...register("precioAlquiler")}
                />
              )}
              <Campo etiqueta="Notas (opcional)" autoComplete="off" error={errors.notas?.message} {...register("notas")} />
            </div>
          </details>
        </>
      )}
      <Button type="submit" tamanio="L" ancho className="compu:col-start-1" procesando={isSubmitting} disabled={!listo}>
        {error === frase("sin_conexion") ? "Reintentar" : completar?.siguiente ? "Guardar y seguir" : "Guardar cliente"}
      </Button>
    </form>
    </>
  );
}
