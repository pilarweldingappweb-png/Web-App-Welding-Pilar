"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { CircleCheck, Pencil, Printer, ScanLine, Trash2, Truck } from "lucide-react";
import { EscaneoSerie, type RespuestaSerie } from "@/components/features/escaneo/EscaneoSerie";
import { useAlMostrar } from "@/components/features/escaneo/useAlMostrar";
import { useLectorTeclado } from "@/components/features/escaneo/useLectorTeclado";
import { ActionBar } from "@/components/ui/ActionBar";
import { AlertRow } from "@/components/ui/AlertRow";
import { useAvisoSinGuardar } from "@/components/ui/AvisoSinGuardar";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, ButtonLink, claseOpcion } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { LinkText } from "@/components/ui/LinkText";
import { codigoDeError, mensajeDeError } from "@/lib/errores";
import { codigoParaAlta, errorDeCapacidad, esquemaDatosTanda, textoCapacidad, unidadDeGas, vencePrueba, type DatosTanda } from "@/lib/esquemas-tubo";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { CampoCapacidad } from "../CampoCapacidad";

type Gas = { id: string; nombre: string };
type Item = {
  clave: string;
  codigo: string;
  numero: string | null;
  /** Cuántos m³ o kg: se pregunta en cada tubo, no vale para toda la tanda (Rubén, 23/12). */
  capacidad: string;
  noSabe: boolean;
  errorCapacidad?: string;
  /** Datos propios si este tubo no es igual al resto de la tanda. */
  propios: DatosTanda | null;
  /** Clave de idempotencia: un reintento no carga dos veces el mismo tubo. */
  idempotencia: string;
  error: string | null;
};
type Aviso = { tono: "peligro" | "alerta"; texto: string; tuboId?: string } | null;

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const VACIOS: DatosTanda = { gasId: "", material: "", anio: "", phUltima: "", estado: "galpon_lleno" };

/**
 * Alta de tubos nuevos en tanda (18/12): los datos que comparten se cargan una vez y después cada código, con la
 * cámara, el lector USB o a mano. Se guardan todos juntos con "Guardar N tubos".
 */
export function AltaTanda({
  gases,
  codigoInicial,
  seguir,
}: {
  gases: Gas[];
  codigoInicial: string;
  /** Vino de Escanear: al terminar vuelve ahí, con la entrega que estaba haciendo. */
  seguir: { contexto: string; enVisita: boolean } | null;
}) {
  const [datos, setDatos] = useState<DatosTanda>(VACIOS);
  const [errores, setErrores] = useState<Partial<Record<keyof DatosTanda, string>>>({});
  const [items, setItems] = useState<Item[]>([]);
  const [texto, setTexto] = useState("");
  const [aviso, setAviso] = useState<Aviso>(null);
  const [revisando, setRevisando] = useState(false);
  const [camara, setCamara] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hechos, setHechos] = useState<{ id: string; codigo: string }[] | null>(null);
  // Next conserva la pantalla al navegar: al volver a entrar no puede quedar el "Listo" de la vez anterior.
  useAlMostrar(() => setHechos(null));
  const campo = useRef<HTMLInputElement>(null);
  const enCurso = useRef(false);
  // El último estado de la lista, para las validaciones que llegan seguidas del lector o la cámara.
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const { dialogo, liberar } = useAvisoSinGuardar(items.length > 0 && hechos === null, "¿Salís sin guardar los tubos?");

  /** Revisa un código y, si se puede, lo suma a la lista. Devuelve cómo salió (para la cámara). */
  async function sumar(crudo: string): Promise<RespuestaSerie> {
    const leido = codigoParaAlta(crudo);
    if (!leido) {
      setAviso({ tono: "peligro", texto: "Eso no parece un código de tubo. Revisalo y probá de nuevo." });
      return { tono: "peligro", titulo: "Eso no parece un código de tubo" };
    }
    const repetido = itemsRef.current.some((i) => i.codigo === leido.codigo || (leido.numero !== null && i.numero === leido.numero));
    if (repetido) {
      setAviso({ tono: "alerta", texto: `Ya lo agregaste: ${leido.codigo}.` });
      return { tono: "alerta", titulo: "Ya lo agregaste", bajada: leido.codigo };
    }
    setRevisando(true);
    try {
      const filtro = leido.numero ? `codigo.eq.${leido.codigo},numero_grabado.eq.${leido.numero}` : `codigo.eq.${leido.codigo}`;
      const { data, error: e } = await supabaseNavegador().from("tubos").select("id, codigo, tubos_de_clientes(cliente_id)").or(filtro);
      if (e) throw e;
      // El tubo de un cliente puede tener el mismo número que uno nuestro: no es el mismo tubo.
      const cargado = data?.find((t) => t.codigo === leido.codigo || !t.tubos_de_clientes);
      if (cargado) {
        setAviso({ tono: "peligro", texto: `Ya está cargado: ${cargado.codigo}.`, tuboId: cargado.id });
        return { tono: "peligro", titulo: "Ya está cargado", bajada: cargado.codigo };
      }
    } catch (e) {
      setAviso({ tono: "peligro", texto: mensajeDeError(e) });
      return { tono: "peligro", titulo: mensajeDeError(e) };
    } finally {
      setRevisando(false);
    }
    // Pudo entrar otro igual mientras se revisaba la base.
    if (itemsRef.current.some((i) => i.codigo === leido.codigo)) return { tono: "alerta", titulo: "Ya lo agregaste", bajada: leido.codigo };
    const nuevo: Item = { clave: crypto.randomUUID(), ...leido, capacidad: "", noSabe: false, propios: null, idempotencia: crypto.randomUUID(), error: null };
    itemsRef.current = [nuevo, ...itemsRef.current];
    setItems(itemsRef.current);
    setAviso(null);
    return { tono: "ok", titulo: `Sumado: ${leido.codigo}`, bajada: `${itemsRef.current.length} en la lista` };
  }

  async function confirmarCampo(e?: FormEvent) {
    e?.preventDefault();
    if (!texto.trim() || revisando) return;
    const r = await sumar(texto);
    if (r.tono === "ok") setTexto("");
    campo.current?.focus();
  }

  // Código que llega desde Escanear ("Este tubo no está cargado · Darlo de alta").
  const inicial = useRef(false);
  useEffect(() => {
    if (inicial.current || !codigoInicial) return;
    inicial.current = true;
    void sumar(codigoInicial);
  }, [codigoInicial]);

  // Compu: el lector USB funciona sin hacer clic en el campo.
  useLectorTeclado((c) => void sumar(c), !camara && !guardando && editando === null && hechos === null);

  function cambiar<K extends keyof DatosTanda>(k: K, v: DatosTanda[K]) {
    setDatos((d) => ({ ...d, [k]: v }));
    setErrores((x) => ({ ...x, [k]: undefined }));
  }

  const unidadDe = (i: Item) => unidadDeGas(gases.find((g) => g.id === (i.propios ?? datos).gasId)?.nombre);

  async function guardar() {
    if (enCurso.current || items.length === 0) return;
    const revisados = items.map((i) => ({ ...i, errorCapacidad: errorDeCapacidad(i.capacidad, i.noSabe, unidadDe(i)) }));
    const faltaCapacidad = revisados.some((i) => i.errorCapacidad);
    if (faltaCapacidad) setItems(revisados);
    const tanda = esquemaDatosTanda.safeParse(datos);
    if (!tanda.success) {
      const e: Partial<Record<keyof DatosTanda, string>> = {};
      for (const p of tanda.error.issues) e[p.path[0] as keyof DatosTanda] ??= p.message;
      setErrores(e);
      setError("Faltan datos de la tanda: revisá lo marcado en rojo.");
      return;
    }
    if (faltaCapacidad) {
      setError("Falta cuánto tiene cada tubo: revisá lo marcado en rojo.");
      return;
    }
    enCurso.current = true;
    setGuardando(true);
    setError(null);
    const creados: { id: string; codigo: string }[] = [];
    const quedan: Item[] = [];
    for (const item of items) {
      const d = item.propios ?? tanda.data;
      try {
        const { data: id, error: e } = await supabaseNavegador().rpc("alta_tubo", {
          p_codigo: item.codigo,
          p_gas: d.gasId,
          p_numero_grabado: item.numero ?? undefined,
          p_capacidad: textoCapacidad(item.capacidad, unidadDe(item)),
          p_material: d.material || undefined,
          p_anio: d.anio ? Number(d.anio) : undefined,
          p_ph_ultima: d.phUltima || undefined,
          p_estado: d.estado,
          p_idempotency: item.idempotencia,
        });
        if (e) throw e;
        creados.push({ id: String(id), codigo: item.codigo });
      } catch (e) {
        quedan.push({ ...item, error: codigoDeError(e) === "duplicado" ? "Ya está cargado: no se guardó dos veces." : mensajeDeError(e) });
      }
    }
    enCurso.current = false;
    setGuardando(false);
    if (quedan.length === 0) {
      await liberar();
      setItems([]);
      setHechos(creados);
      return;
    }
    // Los que se guardaron salen de la lista; los que no, quedan con su error para reintentar.
    setItems(quedan);
    setHechos(null);
    setError(
      creados.length > 0
        ? `Se guardaron ${creados.length} y ${quedan.length === 1 ? "falta 1" : `faltan ${quedan.length}`}. Revisá ${quedan.length === 1 ? "el marcado" : "los marcados"} y tocá Guardar de nuevo.`
        : `No se guardó ningún tubo. ${quedan[0]!.error}`,
    );
  }

  if (hechos) {
    const ids = hechos.map((h) => h.id).join(",");
    const q = new URLSearchParams(seguir?.contexto);
    if (hechos.length === 1) q.set("codigo", hechos[0]!.codigo);
    return (
      <div className="flex flex-col gap-5">
        <div role="status" className="flex items-center gap-3 rounded-tarjeta bg-ok-bg p-5 text-ok-texto">
          <CircleCheck aria-hidden className="size-8 shrink-0" />
          <p className="text-h2">Listo: {hechos.length === 1 ? "1 tubo dado de alta" : `${hechos.length} tubos dados de alta`}.</p>
        </div>
        {seguir && (
          <ButtonLink href={`/escanear?${q}`} tamanio="L" ancho>
            {seguir.enVisita ? "Seguir con la entrega" : hechos.length === 1 ? "Seguir con este tubo" : "Seguir escaneando"}
          </ButtonLink>
        )}
        {/* Cargado desde Tubos: el paso que sigue es dejárselo a un cliente (Rubén, 23/12: "no sabe cómo cargárselo"). */}
        {!seguir && hechos.length === 1 && datos.estado === "galpon_lleno" && (
          <ButtonLink href={`/visita/cliente?tubo=${hechos[0]!.id}&accion=entrega`} tamanio="L" ancho icono={<Truck aria-hidden />}>
            Dejarlo en un cliente
          </ButtonLink>
        )}
        <ButtonLink href={`/api/tubos/etiquetas?ids=${ids}`} target="_blank" tamanio="L" variante="outline" icono={<Printer aria-hidden />} className="compu:self-start">
          {hechos.length === 1 ? "Imprimir 1 etiqueta" : `Imprimir ${hechos.length} etiquetas`}
        </ButtonLink>
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          <LinkText href="/tubos">Ver los tubos</LinkText>
          <button
            type="button"
            className="min-h-12 text-cuerpo font-bold underline decoration-2 underline-offset-[5px] hover:decoration-4 active:opacity-70"
            onClick={() => {
              setHechos(null);
              setTexto("");
              setAviso(null);
            }}
          >
            Agregar otra tanda
          </button>
        </div>
      </div>
    );
  }

  const n = items.length;
  // Varios iguales: el número se pone una vez y se copia a los que siguen sin contestar.
  const modelo = items.find((i) => i.capacidad && !errorDeCapacidad(i.capacidad, false, unidadDe(i)));
  const sinContestar = modelo ? items.filter((i) => !i.capacidad && !i.noSabe && unidadDe(i) === unidadDe(modelo)) : [];
  const itemEditado = items.find((i) => i.clave === editando) ?? null;

  return (
    <div className="flex flex-col gap-6 compu:grid compu:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] compu:items-start compu:gap-8">
      {/* 1. Datos de la tanda */}
      <section aria-labelledby="paso-datos" className="flex flex-col gap-4 rounded-tarjeta border border-divisor bg-tarjeta p-4 compu:p-6">
        <h2 id="paso-datos" className="text-h2">
          1. Datos de la tanda
        </h2>
        <p className="-mt-2 text-secundario text-tinta-media">Se completan una sola vez y valen para todos los tubos de la lista.</p>
        <CamposDatos gases={gases} datos={datos} errores={errores} onCambiar={cambiar} />
      </section>

      <div className="flex flex-col gap-6">
        {/* 2. Códigos */}
        <section aria-labelledby="paso-codigos" className="flex flex-col gap-3 rounded-tarjeta border border-divisor bg-tarjeta p-4 compu:p-6">
          <h2 id="paso-codigos" className="text-h2">
            2. Códigos
          </h2>
          <Button type="button" variante="outline" tamanio="M" icono={<ScanLine aria-hidden />} onClick={() => setCamara(true)}>
            Escanear etiqueta
          </Button>
          {/* Si no entran juntos (320 px, letra grande), el campo ocupa el renglón y "Agregar" va debajo. */}
          <form onSubmit={(e) => void confirmarCampo(e)} className="flex flex-wrap items-end gap-2.5">
            <div className="min-w-0 flex-[4_1_12rem]">
              <Campo
                ref={campo}
                etiqueta="O escribí el número grabado o el código"
                autoCapitalize="characters"
                enterKeyHint="done"
                value={texto}
                onChange={(e) => {
                  setTexto(e.target.value);
                  if (aviso) setAviso(null);
                }}
                className="[&_input]:codigo"
              />
            </div>
            <Button type="submit" variante="dark" tamanio="M" procesando={revisando} className="grow basis-28">
              Agregar
            </Button>
          </form>
          {aviso && (
            <p role="alert" className={aviso.tono === "peligro" ? "text-cuerpo font-bold text-peligro-texto" : "text-cuerpo font-bold text-alerta-texto"}>
              {aviso.texto}{" "}
              {aviso.tuboId && (
                <Link href={`/tubos/${aviso.tuboId}`} className="underline decoration-2 underline-offset-4">
                  Ver el tubo
                </Link>
              )}
            </p>
          )}
          <p className="hidden text-secundario text-tinta-media compu:block">Con el lector USB no hace falta hacer clic en el campo.</p>
        </section>

        {/* 3. Lista en vivo */}
        <section aria-labelledby="paso-lista" className="flex flex-col gap-3">
          <h2 id="paso-lista" className="text-h2">
            3. Tubos agregados · {n}
          </h2>
          {n === 0 ? (
            <p className="rounded-tarjeta border border-dashed border-borde p-4 text-cuerpo text-tinta-media">Todavía no agregaste ninguno.</p>
          ) : (
            <ul aria-label="Tubos agregados" className="flex flex-col divide-y divide-divisor rounded-tarjeta border border-divisor bg-tarjeta">
              {items.map((i) => (
                <li key={i.clave} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="codigo text-cuerpo-l font-bold">{i.codigo}</p>
                    {i.propios && <p className="text-secundario text-tinta-media">Con datos propios</p>}
                    {i.error && <p className="text-secundario font-bold text-peligro-texto">{i.error}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditando(i.clave)}
                    aria-label={`Editar datos de ${i.codigo}`}
                    className="flex size-12 items-center justify-center rounded-boton-s text-tinta hover:bg-hover active:bg-hover"
                  >
                    <Pencil aria-hidden className="size-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setItems((xs) => xs.filter((x) => x.clave !== i.clave))}
                    aria-label={`Quitar ${i.codigo}`}
                    className="flex size-12 items-center justify-center rounded-boton-s text-peligro-texto hover:bg-hover active:bg-hover"
                  >
                    <Trash2 aria-hidden className="size-5" />
                  </button>
                  <div className="basis-full pb-2">
                    <CampoCapacidad
                      unidad={unidadDe(i)}
                      codigo={i.codigo}
                      valor={i.capacidad}
                      noSabe={i.noSabe}
                      error={i.errorCapacidad}
                      onCambiar={(capacidad, noSabe) => setItems((xs) => xs.map((x) => (x.clave === i.clave ? { ...x, capacidad, noSabe, errorCapacidad: undefined } : x)))}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
          {modelo && sinContestar.length > 0 && (
            <Button
              type="button"
              variante="outline"
              tamanio="M"
              onClick={() => {
                const claves = new Set(sinContestar.map((i) => i.clave));
                setItems((xs) => xs.map((x) => (claves.has(x.clave) ? { ...x, capacidad: modelo.capacidad, errorCapacidad: undefined } : x)));
              }}
            >
              {`Poner ${textoCapacidad(modelo.capacidad, unidadDe(modelo))} ${sinContestar.length === 1 ? "en el que falta" : `en los ${sinContestar.length} que faltan`}`}
            </Button>
          )}
        </section>

        {error && (
          <div role="alert">
            <AlertRow tono="peligro" titulo={error} />
          </div>
        )}

        {/* 4. Guardar (fijo abajo en el celu) */}
        <ActionBar nota={n === 0 ? "Agregá al menos un tubo" : undefined}>
          <Button type="button" tamanio="L" ancho procesando={guardando} disabled={n === 0} onClick={() => void guardar()}>
            {n === 1 ? "Guardar 1 tubo" : `Guardar ${n} tubos`}
          </Button>
        </ActionBar>
      </div>

      {camara && (
        <EscaneoSerie
          titulo="Escaneá las etiquetas de la tanda"
          avance={n === 1 ? "1 en la lista" : `${n} en la lista`}
          onCodigo={sumar}
          textoTerminar="Listo, volver a la lista"
          onTerminar={() => setCamara(false)}
          onCerrar={() => setCamara(false)}
        />
      )}

      <BottomSheet abierto={itemEditado !== null} onCerrar={() => setEditando(null)} titulo={itemEditado ? `Datos de ${itemEditado.codigo}` : "Datos del tubo"}>
        {itemEditado && (
          <EditarPropios
            gases={gases}
            inicial={itemEditado.propios ?? datos}
            conPropios={itemEditado.propios !== null}
            onGuardar={(d) => {
              setItems((xs) => xs.map((x) => (x.clave === itemEditado.clave ? { ...x, propios: d, error: null } : x)));
              setEditando(null);
            }}
            onVolverATanda={() => {
              setItems((xs) => xs.map((x) => (x.clave === itemEditado.clave ? { ...x, propios: null } : x)));
              setEditando(null);
            }}
          />
        )}
      </BottomSheet>
      {dialogo}
    </div>
  );
}

function EditarPropios({
  gases,
  inicial,
  conPropios,
  onGuardar,
  onVolverATanda,
}: {
  gases: Gas[];
  inicial: DatosTanda;
  conPropios: boolean;
  onGuardar: (d: DatosTanda) => void;
  onVolverATanda: () => void;
}) {
  const [d, setD] = useState<DatosTanda>(inicial);
  const [errores, setErrores] = useState<Partial<Record<keyof DatosTanda, string>>>({});
  return (
    <div className="flex flex-col gap-4">
      <p className="text-secundario text-tinta-media">Cambiá solo lo que este tubo tiene distinto al resto.</p>
      <CamposDatos
        gases={gases}
        datos={d}
        errores={errores}
        onCambiar={(k, v) => {
          setD((x) => ({ ...x, [k]: v }));
          setErrores((x) => ({ ...x, [k]: undefined }));
        }}
      />
      <Button
        type="button"
        tamanio="L"
        ancho
        onClick={() => {
          const r = esquemaDatosTanda.safeParse(d);
          if (r.success) return onGuardar(r.data);
          const e: Partial<Record<keyof DatosTanda, string>> = {};
          for (const p of r.error.issues) e[p.path[0] as keyof DatosTanda] ??= p.message;
          setErrores(e);
        }}
      >
        Usar estos datos
      </Button>
      {conPropios && (
        <Button type="button" variante="outline" tamanio="M" ancho onClick={onVolverATanda}>
          Volver a los datos de la tanda
        </Button>
      )}
    </div>
  );
}

function CamposDatos({
  gases,
  datos,
  errores,
  onCambiar,
}: {
  gases: Gas[];
  datos: DatosTanda;
  errores: Partial<Record<keyof DatosTanda, string>>;
  onCambiar: <K extends keyof DatosTanda>(k: K, v: DatosTanda[K]) => void;
}) {
  const vence = vencePrueba(datos.phUltima);
  return (
    <>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-cuerpo font-bold">Gas</legend>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-2.5">
          {gases.map((g) => (
            <button key={g.id} type="button" aria-pressed={datos.gasId === g.id} onClick={() => onCambiar("gasId", g.id)} className={claseOpcion(datos.gasId === g.id)}>
              {g.nombre}
            </button>
          ))}
        </div>
        {errores.gasId && (
          <p role="alert" className="text-secundario font-bold text-peligro-texto">
            Elegí el gas.
          </p>
        )}
      </fieldset>
      <div className="grid grid-cols-2 items-end gap-3">
        <Campo etiqueta="Año de fabricación" inputMode="numeric" placeholder="2015" value={datos.anio} error={errores.anio} onChange={(e) => onCambiar("anio", e.target.value)} />
        <Campo etiqueta="Material" placeholder="Acero" value={datos.material} error={errores.material} onChange={(e) => onCambiar("material", e.target.value)} />
      </div>
      <Campo
        etiqueta="Fecha de la última prueba hidráulica"
        type="date"
        value={datos.phUltima}
        error={errores.phUltima}
        ayuda={vence ? `La próxima vence en ${MESES[vence.getUTCMonth()]} de ${vence.getUTCFullYear()} (5 años).` : "La próxima vence 5 años después."}
        onChange={(e) => onCambiar("phUltima", e.target.value)}
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-cuerpo font-bold">¿Dónde quedan?</legend>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11.5rem),1fr))] gap-2.5">
          {(
            [
              ["galpon_lleno", "Lleno, en el galpón"],
              ["galpon_vacio", "Vacío, en el galpón"],
            ] as const
          ).map(([valor, t]) => (
            <button key={valor} type="button" aria-pressed={datos.estado === valor} onClick={() => onCambiar("estado", valor)} className={claseOpcion(datos.estado === valor)}>
              {t}
            </button>
          ))}
        </div>
      </fieldset>
    </>
  );
}
