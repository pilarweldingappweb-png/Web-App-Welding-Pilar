"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, CircleAlert, Keyboard, LoaderCircle, PenLine, RotateCcw, Trash2, TriangleAlert, Truck, Undo2, X } from "lucide-react";
import { Camara, type EstadoCamara } from "@/components/features/escaneo/Camara";
import { EntradaManual } from "@/components/features/escaneo/EntradaManual";
import { useAlMostrar } from "@/components/features/escaneo/useAlMostrar";
import { useLectorTeclado } from "@/components/features/escaneo/useLectorTeclado";
import { AVISO_LISTO, opcionTubo, ordenarAcciones, useAccionTubo, type Prueba } from "@/components/features/movimientos/accionTubo";
import { useMovimiento } from "@/components/features/movimientos/useMovimiento";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LinkText, LinkTextButton } from "@/components/ui/LinkText";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { esSoloNumeros, normalizarCodigo } from "@/lib/codigo";
import { mensajeDeError } from "@/lib/errores";
import { ESTADOS_TUBO, desdeCuando, dondeEsta, textoEstado, type EstadoTubo } from "@/lib/estados";
import { fechaAr, hoyAr } from "@/lib/fechas";
import { diasEntreFechas } from "@/lib/hoja-de-vida";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { obtenerPosicion } from "@/lib/ubicacion";
import { nombreParaMostrar } from "@/lib/nombre-cliente";

type ItemVisita = { tuboId: string; codigo: string; gas: string; accion: "entrega" | "retiro" };

type Props = {
  esDuenio: boolean;
  /** Plazos de la prueba hidráulica (Configuración), para sugerir la acción como en «¿Qué hacés con este tubo?». */
  plazos: { aviso: number; entrega: number };
  /** Modo visita (benchmarking UX 1.1): la cámara queda abierta y cada tubo se suma a la visita. */
  enCurso: { id: string; clienteId: string; clienteNombre: string; items: ItemVisita[] } | null;
  visita: string | null;
  cliente: string | null;
  /** Nombre del cliente de "¿Dejás otro acá?", para el texto de la acción. */
  clienteNombre?: string | null;
  censo: boolean;
  /** /escanear?debug=1, solo dueño: diagnóstico del escáner (QA 14/12). */
  diagnostico?: boolean;
  /** /escanear?codigo=…: lo leído con el lector USB o el buscador de la compu (empleado, 21/12). */
  codigoInicial?: string | null;
  /** /escanear?visita=…&listo=…: el tubo que se acaba de registrar en otra pantalla, para poder deshacerlo. */
  recienListo?: string | null;
  /** /escanear?manual=1 ("Escribir el número" del Inicio): abre directo el teclado, sin prender la cámara. */
  abrirManual?: boolean;
};

type Tubo = {
  id: string;
  codigo: string;
  gas: string;
  capacidad: string | null;
  estado: EstadoTubo;
  clienteId: string | null;
  clienteNombre: string | null;
  phVence: string | null;
  /** Cliente dueño del tubo; null = es nuestro. */
  duenioNombre: string | null;
};

type Resultado =
  | { tipo: "encontrado"; tubo: Tubo; dias: number | null }
  | { tipo: "no-existe"; codigo: string }
  | { tipo: "varios"; opciones: { codigo: string; detalle: string }[] }
  | { tipo: "error"; mensaje: string }
  | { tipo: "sumado"; item: ItemVisita }
  /** Se deshizo lo último: la cámara queda en pausa, porque sigue viendo la etiqueta y lo volvería a sumar. */
  | { tipo: "deshecho"; codigo: string }
  | { tipo: "ya-esta"; tubo: Tubo }
  /** Lo tiene el cliente de la visita: puede estar contando tubos, no se retira sin preguntar (Rubén, 23/12). */
  | { tipo: "lo-tiene"; tubo: Tubo }
  | { tipo: "duda"; tubo: Tubo }
  | { tipo: "confirmar"; tubo: Tubo; accion: "entrega" | "retiro"; detalle: string };

const prueba = (t: Tubo, plazos: Props["plazos"]): Prueba => ({ dias: t.phVence ? diasEntreFechas(hoyAr(), t.phVence) : null, ...plazos });
const vencida = (t: Tubo) => t.phVence !== null && t.phVence < hoyAr();
const fechaPrueba = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-AR", { timeZone: "UTC" });
const cuantos = (n: number) => (n === 1 ? "1 tubo" : `${n} tubos`);

/**
 * Escanear (§9.4 y benchmarking UX 1.1, Sortly y Onfleet): al leer, sube una tarjeta abajo sin salir de la
 * cámara, con dónde está el tubo y la acción sugerida. Con una visita abierta, la cámara sigue abierta: cada
 * tubo se suma con su acción y abajo queda "Terminar y firmar".
 */
export function EscanearCliente({ esDuenio, plazos, enCurso, visita, cliente, clienteNombre = null, censo, diagnostico = false, codigoInicial = null, abrirManual = false, recienListo = null }: Props) {
  const router = useRouter();
  const { registrar, reiniciar } = useMovimiento();
  const [estadoCamara, setEstadoCamara] = useState<EstadoCamara>("iniciando");
  const [segundos, setSegundos] = useState(0);
  const [buscando, setBuscando] = useState(false);
  const itemListo = enCurso?.items.find((i) => i.tuboId === recienListo);
  const alEmpezar: Resultado | null = itemListo ? { tipo: "sumado", item: itemListo } : null;
  const [resultado, setResultado] = useState<Resultado | null>(alEmpezar);
  const [manual, setManual] = useState(abrirManual);
  // La cámara (y el permiso que pide el celu) recién cuando se la necesita.
  const [conCamara, setConCamara] = useState(!abrirManual);
  // En la visita, si el tubo se escribió a mano, el teclado se vuelve a abrir para el siguiente (QA 18/12).
  const porTeclado = useRef(false);
  const [items, setItems] = useState<ItemVisita[]>(enCurso?.items ?? []);
  const [verLista, setVerLista] = useState(false);
  const ultimo = useRef<{ codigo: string; momento: number } | null>(null);
  const [quitando, setQuitando] = useState<string | null>(null);
  const { mostrar } = useToast();

  /** Quitar un tubo de la visita antes de firmar: el tubo vuelve a como estaba. */
  async function quitar(i: ItemVisita, deshacer = false) {
    if (!enCurso) return;
    setQuitando(i.tuboId);
    try {
      const { error } = await supabaseNavegador().rpc("quitar_de_visita", { p_visita: enCurso.id, p_tubo: i.tuboId });
      if (error) throw error;
      setItems((xs) => xs.filter((x) => x.tuboId !== i.tuboId));
      ultimo.current = null;
      if (deshacer) {
        setResultado({ tipo: "deshecho", codigo: i.codigo });
        return;
      }
      setResultado(null);
      mostrar(`Listo: el ${i.codigo} ya no está en esta entrega`);
    } catch (e) {
      mostrar(mensajeDeError(e));
    } finally {
      setQuitando(null);
    }
  }
  const modoVisita = enCurso !== null && !censo;

  // Next conserva la pantalla al navegar (Activity): al volver a mostrarse, arranca de cero.
  useAlMostrar(() => {
    setResultado(alEmpezar);
    setManual(abrirManual);
    setConCamara(!abrirManual);
    setSegundos(0);
    setItems(enCurso?.items ?? []);
    ultimo.current = null;
  }, [visita, cliente, censo, enCurso?.items.length]);

  const contexto = new URLSearchParams();
  if (visita) contexto.set("visita", visita);
  if (cliente) contexto.set("cliente", cliente);
  const sufijo = contexto.size ? `?${contexto}` : "";
  /** Alta de un tubo nuestro; al terminar se vuelve acá, a la misma entrega. */
  const deAlta = (codigo: string) => {
    const q = new URLSearchParams(contexto);
    q.set("codigo", codigo);
    if (!censo) q.set("desde", "escanear");
    return `/tubos/nuevo?${q}`;
  };
  const deCliente = (codigo?: string) => {
    const q = new URLSearchParams();
    if (visita) q.set("visita", visita);
    if (codigo) q.set("codigo", codigo);
    return `/tubos/de-cliente${q.size ? `?${q}` : ""}`;
  };

  const sumar = useCallback(
    async (tubo: Tubo, accion: "entrega" | "retiro", confirmado = false) => {
      if (!enCurso) return;
      setBuscando(true);
      try {
        const posicion = await obtenerPosicion({ maximoAntiguedadMs: 120_000 });
        const r = await registrar({ tubo: tubo.id, tipo: accion, cliente: enCurso.clienteId, visita: enCurso.id, posicion, lleno: false }, confirmado);
        if (!r.ok) {
          if (r.codigo === "requiere_confirmacion" && "detalle" in r) setResultado({ tipo: "confirmar", tubo, accion, detalle: r.detalle });
          else setResultado({ tipo: "error", mensaje: "mensaje" in r ? r.mensaje : "No pudimos sumar este tubo." });
          return;
        }
        const item: ItemVisita = { tuboId: tubo.id, codigo: tubo.codigo, gas: tubo.gas, accion };
        setItems((xs) => [...xs, item]);
        setResultado({ tipo: "sumado", item });
        if (porTeclado.current) setManual(true);
      } catch (e) {
        setResultado({ tipo: "error", mensaje: mensajeDeError(e) });
      } finally {
        setBuscando(false);
      }
    },
    [enCurso, registrar],
  );

  const buscar = useCallback(
    async (texto: string, aMano = false, recienCargado = false) => {
      const codigo = normalizarCodigo(texto);
      if (!codigo) return;
      // En modo visita la cámara sigue viendo la etiqueta que se acaba de leer: no se vuelve a buscar.
      if (modoVisita && !aMano && ultimo.current?.codigo === codigo && Date.now() - ultimo.current.momento < 4000) return;
      ultimo.current = { codigo, momento: Date.now() };
      setBuscando(true);
      setManual(false);
      // iPhone: después de escribir con el teclado, la vista puede quedar corrida; esta pantalla no se mueve.
      window.setTimeout(() => window.scrollTo(0, 0), 50);
      try {
        const supabase = supabaseNavegador();
        const { data, error } = await supabase.rpc("buscar_tubo", { p_texto: codigo });
        if (error) throw error;
        const t = data?.[0];
        if (!t) {
          setResultado({ tipo: "no-existe", codigo });
          return;
        }
        // El mismo número en uno nuestro y en uno de un cliente (o de dos clientes): se pregunta cuál es.
        if (data.length > 1 && esSoloNumeros(codigo)) {
          setResultado({
            tipo: "varios",
            opciones: data.map((x) => ({ codigo: x.codigo, detalle: `${x.propietario_nombre ? `Es de ${nombreParaMostrar(x.propietario_nombre)}` : "Nuestro"} · ${x.gas}` })),
          });
          return;
        }
        const tubo: Tubo = {
          id: t.id,
          codigo: t.codigo,
          gas: t.gas,
          capacidad: t.capacidad,
          estado: t.estado,
          clienteId: t.cliente_id,
          clienteNombre: t.cliente_nombre ? nombreParaMostrar(t.cliente_nombre) : t.cliente_nombre,
          phVence: t.ph_vence,
          duenioNombre: t.propietario_nombre ? nombreParaMostrar(t.propietario_nombre) : null,
        };
        if (modoVisita && enCurso) {
          if (items.some((i) => i.tuboId === tubo.id)) {
            setResultado({ tipo: "ya-esta", tubo });
            return;
          }
          // La acción que corresponde por su estado (las mismas reglas de «¿Qué hacés con este tubo?"). Si está
          // en este cliente, se retira; si hay más de una posible, se pregunta.
          const { acciones } = ordenarAcciones({ estado: tubo.estado, esDuenio, enVisita: true, phVencida: vencida(tubo), prueba: prueba(tubo, plazos) });
          const posibles = [...new Set(acciones.filter((a): a is "entrega" | "retiro" => a === "entrega" || a === "retiro"))];
          const accion = tubo.estado === "cliente" && tubo.clienteId === enCurso.clienteId ? "retiro" : posibles.length === 1 ? posibles[0]! : null;
          reiniciar();
          // Entregar un tubo vacío se puede, pero no es lo común: se pregunta antes.
          if (accion === "entrega" && tubo.estado === "galpon_vacio")
            setResultado({ tipo: "confirmar", tubo, accion, detalle: `El ${tubo.codigo} está vacío en tu galpón. ¿Lo entregás igual?` });
          // Escanear uno que ya tiene el cliente no lo retira solo. Se pregunta en el primero; cuando la visita ya tiene
          // un retiro, los que siguen se suman directo. El que se acaba de cargar a mano para retirarlo no pregunta.
          else if (accion === "retiro" && tubo.estado === "cliente" && !recienCargado && !items.some((i) => i.accion === "retiro")) setResultado({ tipo: "lo-tiene", tubo });
          else if (accion) await sumar(tubo, accion);
          else if (posibles.length === 0)
            setResultado({
              tipo: "error",
              mensaje:
                vencida(tubo) && tubo.estado !== "cliente"
                  ? `El ${tubo.codigo} tiene la prueba hidráulica vencida desde el ${fechaPrueba(tubo.phVence!)}: no se puede entregar.`
                  : `El ${tubo.codigo} está ${dondeEsta(tubo.estado, tubo.clienteNombre, null).toLowerCase()}: acá no se puede entregar ni retirar.`,
            });
          else setResultado({ tipo: "duda", tubo });
          return;
        }
        // Desde cuándo está donde está (solo el dueño ve los movimientos).
        let dias: number | null = null;
        if (esDuenio && !censo) {
          const { data: m } = await supabase.from("movimientos").select("ocurrido_en").eq("tubo_id", tubo.id).order("ocurrido_en", { ascending: false }).limit(1).maybeSingle();
          if (m?.ocurrido_en) dias = diasEntreFechas(fechaAr(new Date(m.ocurrido_en)), hoyAr());
        }
        setResultado({ tipo: "encontrado", tubo, dias });
      } catch (e) {
        setResultado({ tipo: "error", mensaje: mensajeDeError(e) });
      } finally {
        setBuscando(false);
      }
    },
    [modoVisita, enCurso, items, esDuenio, censo, plazos, reiniciar, sumar],
  );

  function cerrar() {
    if (visita) router.push(`/visita/${visita}`);
    else if (censo) router.push("/tubos");
    else router.push("/");
  }

  function seguirEscaneando() {
    setConCamara(true);
    setResultado(null);
    setSegundos(0);
    ultimo.current = null;
  }

  const sinCamara = estadoCamara === "sin-permiso" || estadoCamara === "sin-camara";
  // En modo visita, después de sumar un tubo la cámara sigue leyendo.
  const sigueLeyendo = modoVisita && (resultado?.tipo === "sumado" || resultado?.tipo === "ya-esta");
  const pausada = manual || buscando || (resultado !== null && !sigueLeyendo);
  // Lector de códigos USB o Bluetooth: escribe el código y manda Enter.
  useLectorTeclado((t) => void buscar(t, true), !pausada);
  // Llega con un código ya leído: se busca una sola vez, como si se hubiera escrito a mano.
  const inicial = useRef(codigoInicial);
  useEffect(() => {
    if (!inicial.current) return;
    const codigo = inicial.current;
    inicial.current = null;
    void buscar(codigo, true, true);
  }, [buscar]);

  const entregas = items.filter((i) => i.accion === "entrega").length;
  const resumen = [entregas > 0 && `Entregás ${entregas}`, items.length - entregas > 0 && `Retirás ${items.length - entregas}`].filter(Boolean).join(" · ");

  return (
    <div className="superficie-oscura fixed inset-0 z-50 flex flex-col bg-tinta text-blanco compu:[&>.relative]:mx-auto compu:[&>.relative]:w-full compu:[&>.relative]:max-w-[40rem]">
      {!sinCamara && conCamara && <Camara pausada={pausada} onLeido={buscar} onEstado={setEstadoCamara} onSegundos={setSegundos} diagnostico={diagnostico} />}

      <div className="relative z-10 flex flex-col items-center gap-4 px-5 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="flex w-full items-center justify-between gap-2">
          <button type="button" onClick={cerrar} className="flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-tinta px-4 text-boton-s font-bold">
            <X aria-hidden className="size-6" />
            Cerrar
          </button>
          {modoVisita && enCurso && (
            // Contador fijo de la visita: tocándolo se ven los tubos.
            <button
              type="button"
              data-contador-visita
              onClick={() => setVerLista(true)}
              className="flex min-h-12 min-w-0 items-center gap-2 rounded-[1.5rem] bg-tarjeta px-4 py-1.5 text-tinta"
            >
              {/* Hasta dos renglones: cortado ("QA-TEST Client…") no se sabía de qué cliente era (auditoría UX 20/12). */}
              <span className="line-clamp-2 min-w-0 text-left text-boton-s leading-tight font-bold">{enCurso.clienteNombre}</span>
              <span className="cifra shrink-0 text-boton-s font-bold">· {cuantos(items.length)}</span>
            </button>
          )}
        </div>
        <h1 className="max-w-80 text-center text-h2 text-balance">
          {censo ? "Modo censo: escaneá un tubo para darlo de alta" : modoVisita ? "Escaneá los tubos de esta entrega" : "Apuntá a la etiqueta con código de barras"}
        </h1>
        {conCamara && estadoCamara === "iniciando" && !resultado && (
          <p role="status" className="max-w-80 rounded-tarjeta bg-tinta px-4 py-2 text-center text-cuerpo font-bold text-balance">
            Si el celu te pregunta, tocá «Permitir» para usar la cámara.
          </p>
        )}
        {!sinCamara && !resultado && segundos >= 4 && (
          // 15/12: muchos iPhone no enfocan de muy cerca desde el navegador; a un palmo la etiqueta salía
          // borrosa. Se pide que se vea nítida, a la distancia que haga falta.
          <p role="status" className="max-w-80 rounded-tarjeta bg-tinta px-4 py-2 text-center text-cuerpo font-bold text-balance">
            Si la etiqueta se ve borrosa, alejá un poco el celu
          </p>
        )}
      </div>

      {sinCamara && !resultado && (
        <div className="relative z-10 mx-5 mt-6 flex flex-col gap-3 rounded-tarjeta bg-tarjeta p-5 text-tinta">
          <h2 className="text-h2">{estadoCamara === "sin-permiso" ? "La cámara no tiene permiso" : "No encontramos la cámara"}</h2>
          {estadoCamara === "sin-permiso" ? (
            <>
              <p className="text-cuerpo">Para habilitarla:</p>
              <ul className="flex list-disc flex-col gap-1.5 pl-5 text-cuerpo">
                <li>En Android: tocá el candado al lado de la dirección, después Permisos → Cámara → Permitir.</li>
                <li>En iPhone: Ajustes → Safari → Cámara → Permitir.</li>
              </ul>
              <p className="text-cuerpo text-tinta-media">Mientras tanto, escribí el número grabado en la chapita del tubo.</p>
            </>
          ) : (
            <p className="text-cuerpo">Escribí el número grabado en la chapita del tubo.</p>
          )}
          {/* Con "Terminar y firmar" abajo, este no va en naranja (una sola acción principal). */}
          <Button tamanio="L" ancho variante={modoVisita && items.length > 0 ? "dark" : "primary"} icono={<Keyboard aria-hidden />} onClick={() => setManual(true)}>
            Escribir el número grabado
          </Button>
        </div>
      )}

      <div className="relative z-10 mt-auto flex flex-col gap-2.5 px-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
        {resultado ? (
          modoVisita ? (
            <TarjetaVisita
              resultado={resultado}
              esDuenio={esDuenio}
              clienteNombre={enCurso?.clienteNombre ?? "el cliente"}
              procesando={buscando || quitando !== null}
              onDeshacer={(i) => void quitar(i, true)}
              onSumar={(t, a, confirmado) => void sumar(t, a, confirmado)}
              onAlta={(codigo) => router.push(deAlta(codigo))}
              onDeCliente={(codigo) => router.push(deCliente(codigo))}
              onElegir={(codigo) => void buscar(codigo, true)}
              onOtro={seguirEscaneando}
              sufijo={sufijo}
            />
          ) : resultado.tipo === "encontrado" && !censo ? (
            <TarjetaTubo
              key={resultado.tubo.id}
              tubo={resultado.tubo}
              dias={resultado.dias}
              esDuenio={esDuenio}
              plazos={plazos}
              cliente={cliente ? { id: cliente, nombre: clienteNombre } : null}
              sufijo={sufijo}
              onOtro={seguirEscaneando}
            />
          ) : (
            <TarjetaSimple
              resultado={resultado}
              esDuenio={esDuenio}
              censo={censo}
              onAlta={(codigo) => router.push(deAlta(codigo))}
              onDeCliente={(codigo) => router.push(deCliente(codigo))}
              onElegir={(codigo) => void buscar(codigo, true)}
              onOtro={seguirEscaneando}
            />
          )
        ) : (
          !sinCamara && (
            <div className="flex flex-col items-center gap-2 rounded-tarjeta bg-tarjeta p-3 text-tinta">
              {segundos >= 10 && <p className="text-cuerpo font-bold">¿No lee la etiqueta?</p>}
              <LinkTextButton onClick={() => setManual(true)} icono={<Keyboard aria-hidden />}>
                No lee: escribir el número grabado
              </LinkTextButton>
            </div>
          )
        )}
        {sigueLeyendo && (
          <div className="flex justify-center rounded-tarjeta bg-tarjeta px-3 text-tinta">
            <LinkTextButton onClick={() => setManual(true)} icono={<Keyboard aria-hidden />}>
              No lee: escribir el número grabado
            </LinkTextButton>
          </div>
        )}
        {modoVisita && enCurso && items.length > 0 && (
          <ButtonLink href={`/visita/${enCurso.id}/firma`} tamanio="L" ancho icono={<PenLine aria-hidden />}>
            Terminar y firmar
          </ButtonLink>
        )}
      </div>

      <EntradaManual
        abierta={manual}
        onCerrar={() => {
          porTeclado.current = false;
          setConCamara(true);
          setManual(false);
        }}
        onBuscar={(t) => {
          porTeclado.current = modoVisita;
          void buscar(t, true);
        }}
        buscando={buscando}
        onSinNumero={
          censo
            ? undefined
            : () => {
                // Primero se cierra la hoja: abierta, bloquea los toques de la pantalla siguiente. `replace` ocupa su
                // lugar en el historial.
                setManual(false);
                router.replace(deCliente());
              }
        }
        aviso={resultado?.tipo === "sumado" ? `Listo: ${resultado.item.codigo} ${resultado.item.accion === "entrega" ? `ya quedó en ${enCurso?.clienteNombre ?? "el cliente"}` : "lo retirás"}` : null}
      />

      {modoVisita && enCurso && (
        <BottomSheet abierto={verLista} onCerrar={() => setVerLista(false)} titulo={`${enCurso.clienteNombre}: ${cuantos(items.length)}`}>
          <div className="flex flex-col gap-3 text-tinta">
            <p className="text-cuerpo font-bold">{resumen || "Todavía no sumaste tubos."}</p>
            <ul className="flex flex-col divide-y divide-divisor">
              {items.map((i) => (
                <li key={i.tuboId} className="flex min-h-12 items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="codigo font-bold">{i.codigo}</span> <span className="text-tinta-media">· {i.gas}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <StatusBadge estado={i.accion === "entrega" ? "info" : "neutro"}>{i.accion === "entrega" ? "Entregás" : "Retirás"}</StatusBadge>
                    <button
                      type="button"
                      aria-label={`Quitar ${i.codigo}`}
                      disabled={quitando !== null}
                      onClick={() => void quitar(i)}
                      className="flex min-h-12 items-center gap-1 rounded-boton-s px-2 text-boton-s font-bold text-peligro-texto hover:bg-hover disabled:opacity-55"
                    >
                      {quitando === i.tuboId ? <LoaderCircle aria-hidden className="size-5 animate-spin motion-reduce:animate-none" /> : <Trash2 aria-hidden className="size-5" />}
                      Quitar
                    </button>
                  </span>
                </li>
              ))}
            </ul>
            <LinkText href={`/visita/${enCurso.id}`} replace className="self-start">
              Ver la visita completa
            </LinkText>
          </div>
        </BottomSheet>
      )}
    </div>
  );
}

const CLASE_TARJETA = "flex flex-col gap-3 rounded-tarjeta bg-tarjeta p-4 text-tinta";

function Encabezado({ icono, tono, codigo, linea, sublinea, grande = false }: { icono: ReactNode; tono: string; codigo: string; linea?: string; sublinea?: string; grande?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden className={cn("flex size-12 shrink-0 items-center justify-center rounded-full [&_svg]:size-7", tono)}>
        {icono}
      </span>
      <div className="min-w-0">
        <p className={cn("codigo [overflow-wrap:anywhere]", grande ? "text-cuerpo-l" : "text-h2")}>{codigo}</p>
        {linea && <p className={grande ? "text-h2 font-bold" : "text-cuerpo font-bold"}>{linea}</p>}
        {sublinea && <p className="text-secundario text-tinta-media">{sublinea}</p>}
      </div>
    </div>
  );
}

function AlertaPrueba({ tubo, porVencer }: { tubo: Tubo; porVencer: boolean }) {
  if (!tubo.phVence || tubo.estado === "baja") return null;
  if (vencida(tubo))
    return (
      <p className="flex items-center gap-2 rounded-boton-s bg-peligro-bg px-3 py-2 text-cuerpo font-bold text-peligro-texto">
        <TriangleAlert aria-hidden className="size-5 shrink-0" />
        Prueba hidráulica vencida desde el {fechaPrueba(tubo.phVence)}
      </p>
    );
  if (porVencer)
    return (
      <p className="flex items-center gap-2 rounded-boton-s bg-alerta-bg px-3 py-2 text-cuerpo font-bold text-alerta-texto">
        <TriangleAlert aria-hidden className="size-5 shrink-0" />
        La prueba hidráulica vence el {fechaPrueba(tubo.phVence)}
      </p>
    );
  return null;
}

/** Tarjeta de un tubo leído sin visita: dónde está y desde cuándo, la prueba y la acción sugerida. */
function TarjetaTubo({
  tubo,
  dias,
  esDuenio,
  plazos,
  cliente,
  sufijo,
  onOtro,
}: {
  tubo: Tubo;
  dias: number | null;
  esDuenio: boolean;
  plazos: Props["plazos"];
  cliente: { id: string; nombre: string | null } | null;
  sufijo: string;
  onOtro: () => void;
}) {
  const router = useRouter();
  const { mostrar } = useToast();
  const { acciones, porVencer } = ordenarAcciones({ estado: tubo.estado, esDuenio, enVisita: Boolean(cliente), phVencida: vencida(tubo), prueba: prueba(tubo, plazos) });
  const { ejecutar, error, confirmacion, setConfirmacion, eligiendo, procesando } = useAccionTubo({
    tubo,
    visita: null,
    cliente: cliente ? { id: cliente.id } : null,
    alTerminar: ({ visita, accion }) => {
      if (visita) {
        router.replace(`/escanear?visita=${visita}&listo=${tubo.id}`);
        return;
      }
      mostrar(`Listo: el ${tubo.codigo} ${AVISO_LISTO[accion] ?? "quedó registrado"}`);
      onOtro();
    },
  });
  const sugerida = acciones[0];
  // Lo tiene un cliente: casi siempre se escanea para saber dónde está o contar. Retirarlo queda segundo y pregunta.
  const loTiene = tubo.estado === "cliente" && tubo.clienteNombre !== null;
  const [retirando, setRetirando] = useState(false);
  const o = sugerida ? opcionTubo(sugerida, tubo.estado, cliente?.nombre ?? null) : null;

  return (
    <div className={CLASE_TARJETA}>
      {/* El ícono dice el estado (ui.png, regla 3): rojo con la prueba vencida, amarillo si está por vencer. */}
      <Encabezado
        icono={vencida(tubo) ? <CircleAlert strokeWidth={2.6} /> : porVencer ? <TriangleAlert strokeWidth={2.6} /> : <Check strokeWidth={3} />}
        tono={vencida(tubo) ? "bg-peligro-bg text-peligro" : porVencer ? "bg-alerta-bg text-alerta" : "bg-ok-bg text-ok"}
        codigo={tubo.codigo}
        linea={loTiene ? `Lo tiene ${tubo.clienteNombre}` : dondeEsta(tubo.estado, tubo.clienteNombre, dias)}
        sublinea={[loTiene && dias !== null && desdeCuando(dias), tubo.gas, tubo.capacidad].filter(Boolean).join(" · ")}
        grande={loTiene}
      />
      {tubo.duenioNombre && <p className="text-cuerpo font-bold">Es de {tubo.duenioNombre}</p>}
      <AlertaPrueba tubo={tubo} porVencer={porVencer} />
      {error && (
        <p role="alert" className="text-cuerpo font-bold text-peligro-texto">
          {error}
        </p>
      )}
      {loTiene && (
        <Button tamanio="L" ancho onClick={onOtro}>
          Escanear otro
        </Button>
      )}
      {sugerida && o && loTiene ? (
        <Button
          tamanio="M"
          variante="outline"
          ancho
          icono={o.icono}
          procesando={eligiendo === sugerida}
          disabled={procesando || (eligiendo !== null && eligiendo !== sugerida)}
          onClick={() => (sugerida === "retiro" ? setRetirando(true) : void ejecutar(sugerida))}
        >
          {o.titulo}
        </Button>
      ) : sugerida && o ? (
        <Button tamanio="L" ancho icono={o.icono} procesando={eligiendo === sugerida} disabled={procesando || (eligiendo !== null && eligiendo !== sugerida)} onClick={() => void ejecutar(sugerida)}>
          {o.titulo}
        </Button>
      ) : (
        <p className="text-cuerpo text-tinta-media">{esDuenio ? "Desde acá no hay nada para hacer con este tubo." : "Con este tubo no tenés nada para hacer. Avisale al dueño."}</p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        {/* Sin nada para hacer, el empleado no tiene "Otras opciones": llevaba a una pantalla vacía (21/12). */}
        {acciones.length > 1 || (!sugerida && esDuenio) ? <LinkText href={`/tubos/${tubo.id}/accion${sufijo}`}>Otras opciones</LinkText> : <span />}
        {!loTiene && <LinkTextButton onClick={onOtro}>Escanear otro</LinkTextButton>}
      </div>
      <ConfirmDialog
        abierto={retirando}
        titulo={`¿Lo retirás de ${tubo.clienteNombre ?? "el cliente"}?`}
        mensaje={`El ${tubo.codigo} deja de figurar ahí. Si solo estás mirando qué tubos tiene, tocá Cancelar.`}
        textoConfirmar="Sí, lo retiro"
        onCancelar={() => setRetirando(false)}
        onConfirmar={() => {
          setRetirando(false);
          void ejecutar("retiro");
        }}
      />
      <ConfirmDialog
        abierto={confirmacion !== null}
        titulo="¿Seguís?"
        mensaje={confirmacion?.detalle ?? ""}
        textoConfirmar="Sí, seguir"
        procesando={procesando}
        onCancelar={() => setConfirmacion(null)}
        onConfirmar={() => {
          const c = confirmacion;
          setConfirmacion(null);
          if (c) void ejecutar(c.accion, true, c.visita);
        }}
      />
    </div>
  );
}

/** Modo visita: tubo sumado, repetido, duda entre entregar y retirar, confirmación o error. */
function TarjetaVisita({
  resultado,
  esDuenio,
  clienteNombre,
  procesando,
  onDeshacer,
  onSumar,
  onAlta,
  onDeCliente,
  onElegir,
  onOtro,
  sufijo,
}: {
  resultado: Resultado;
  esDuenio: boolean;
  clienteNombre: string;
  procesando: boolean;
  onDeshacer: (i: ItemVisita) => void;
  onSumar: (t: Tubo, accion: "entrega" | "retiro", confirmado?: boolean) => void;
  onAlta: (codigo: string) => void;
  onDeCliente: (codigo: string) => void;
  onElegir: (codigo: string) => void;
  onOtro: () => void;
  sufijo: string;
}) {
  switch (resultado.tipo) {
    case "sumado":
      return (
        <div className={CLASE_TARJETA}>
          <div role="status">
          <Encabezado
            icono={resultado.item.accion === "entrega" ? <Truck /> : <Undo2 />}
            tono="bg-ok-bg text-ok"
            codigo={resultado.item.codigo}
            linea={resultado.item.accion === "entrega" ? `Listo: ya quedó en ${clienteNombre}` : "Sumado: lo retirás"}
            sublinea={resultado.item.accion === "entrega" ? "No hace falta volver a escanearlo. Seguí con otro." : "Escaneá el que sigue"}
            grande
          />
          </div>
          <Button variante="outline" tamanio="M" ancho procesando={procesando} icono={<RotateCcw aria-hidden />} onClick={() => onDeshacer(resultado.item)}>
            Deshacer
          </Button>
        </div>
      );
    case "deshecho":
      return (
        <div className={CLASE_TARJETA}>
          <div role="status">
            <Encabezado icono={<RotateCcw />} tono="bg-info-bg text-info" codigo={resultado.codigo} linea="Deshecho: volvió a como estaba" grande />
          </div>
          <Button variante="dark" tamanio="L" ancho onClick={onOtro}>
            Escanear otro
          </Button>
        </div>
      );
    case "lo-tiene":
      return (
        <div className={CLASE_TARJETA}>
          <Encabezado icono={<Check strokeWidth={3} />} tono="bg-info-bg text-info" codigo={resultado.tubo.codigo} linea={`Lo tiene ${clienteNombre}`} sublinea={`${resultado.tubo.gas} · Ya está cargado`} grande />
          <Button variante="dark" tamanio="L" ancho onClick={onOtro}>
            Escanear otro
          </Button>
          <Button variante="outline" tamanio="M" ancho disabled={procesando} icono={<Undo2 aria-hidden />} onClick={() => onSumar(resultado.tubo, "retiro")}>
            Lo retiro vacío
          </Button>
        </div>
      );
    case "ya-esta":
      return (
        <div className={CLASE_TARJETA} role="status">
          <Encabezado icono={<Check strokeWidth={3} />} tono="bg-info-bg text-info" codigo={resultado.tubo.codigo} linea="Ya está en esta entrega" />
        </div>
      );
    case "duda":
      return (
        <div className={CLASE_TARJETA}>
          <Encabezado
            icono={<CircleAlert />}
            tono="bg-alerta-bg text-alerta-texto"
            codigo={resultado.tubo.codigo}
            linea="¿Lo entregás o lo retirás?"
            sublinea={dondeEsta(resultado.tubo.estado, resultado.tubo.clienteNombre, null)}
          />
          <div className="grid grid-cols-2 gap-2.5">
            <Button variante="dark" tamanio="L" disabled={procesando} icono={<Truck aria-hidden />} onClick={() => onSumar(resultado.tubo, "entrega")}>
              Lo entrego
            </Button>
            <Button variante="outline" tamanio="L" disabled={procesando} icono={<Undo2 aria-hidden />} onClick={() => onSumar(resultado.tubo, "retiro")}>
              Lo retiro
            </Button>
          </div>
          <div className="flex flex-wrap justify-between gap-x-4">
            <LinkText href={`/tubos/${resultado.tubo.id}/accion${sufijo}`}>Otras opciones</LinkText>
            <LinkTextButton onClick={onOtro}>Escanear otro</LinkTextButton>
          </div>
        </div>
      );
    case "confirmar":
      return (
        <div className={CLASE_TARJETA}>
          <Encabezado icono={<CircleAlert />} tono="bg-alerta-bg text-alerta-texto" codigo={resultado.tubo.codigo} linea="¿Seguís?" />
          <p className="text-cuerpo">{resultado.detalle}</p>
          <div className="grid grid-cols-2 gap-2.5">
            <Button variante="dark" tamanio="L" disabled={procesando} onClick={() => onSumar(resultado.tubo, resultado.accion, true)}>
              Sí, seguir
            </Button>
            <Button variante="outline" tamanio="L" onClick={onOtro}>
              No
            </Button>
          </div>
        </div>
      );
    default:
      return <TarjetaSimple resultado={resultado} esDuenio={esDuenio} censo={false} onAlta={onAlta} onDeCliente={onDeCliente} onElegir={onElegir} onOtro={onOtro} sinNaranja />;
  }
}

/** Error, tubo no cargado y modo censo. */
function TarjetaSimple({
  resultado,
  esDuenio,
  censo,
  onAlta,
  onDeCliente,
  onElegir,
  onOtro,
  sinNaranja = false,
}: {
  resultado: Resultado;
  esDuenio: boolean;
  censo: boolean;
  onAlta: (codigo: string) => void;
  onDeCliente: (codigo: string) => void;
  onElegir: (codigo: string) => void;
  onOtro: () => void;
  /** Con "Terminar y firmar" abajo (modo visita), las acciones de la tarjeta no van en naranja. */
  sinNaranja?: boolean;
}) {
  const variante = sinNaranja ? "dark" : "primary";
  if (resultado.tipo === "error") {
    return (
      <div className={CLASE_TARJETA}>
        <p role="alert" className="text-cuerpo-l font-bold">
          {resultado.mensaje}
        </p>
        <Button tamanio="L" ancho variante={variante} onClick={onOtro}>
          Escanear otro
        </Button>
      </div>
    );
  }
  if (resultado.tipo === "varios") {
    return (
      <div className={CLASE_TARJETA}>
        <p role="status" className="text-cuerpo-l font-bold">Hay más de un tubo con ese número. ¿Cuál es?</p>
        {resultado.opciones.map((o) => (
          <Button key={o.codigo} variante="outline" tamanio="L" ancho onClick={() => onElegir(o.codigo)}>
            <span className="flex flex-col items-center">
              <span className="codigo">{o.codigo}</span>
              <span className="text-secundario font-normal">{o.detalle}</span>
            </span>
          </Button>
        ))}
        <LinkTextButton className="self-center" onClick={onOtro}>
          Escanear otro
        </LinkTextButton>
      </div>
    );
  }
  if (resultado.tipo === "no-existe") {
    return (
      <div className={CLASE_TARJETA}>
        <Encabezado
          icono={<CircleAlert />}
          tono="bg-alerta-bg text-alerta-texto"
          codigo={resultado.codigo}
          linea={esDuenio ? "Este tubo no está cargado" : "Este tubo no está cargado. Si es nuestro, avisale al dueño."}
          sublinea={pareceDeProducto(resultado.codigo) ? "Ojo: parece el código de barras de un producto, no la etiqueta del tubo." : undefined}
        />
        {esDuenio && (
          <Button tamanio="L" ancho variante={variante} onClick={() => onAlta(resultado.codigo)}>
            Es nuestro: darlo de alta
          </Button>
        )}
        {!censo && (
          <Button tamanio={esDuenio ? "M" : "L"} ancho variante={esDuenio ? "outline" : variante} onClick={() => onDeCliente(resultado.codigo)}>
            Es de un cliente: cargarlo
          </Button>
        )}
        <Button variante="outline" tamanio="M" ancho onClick={onOtro}>
          Escanear otro
        </Button>
      </div>
    );
  }
  if (resultado.tipo !== "encontrado") return null;
  const { tubo } = resultado;
  // Modo censo: ya está cargado, no se duplica.
  return (
    <div className={CLASE_TARJETA}>
      <Encabezado icono={<Check strokeWidth={3} />} tono="bg-ok-bg text-ok" codigo={tubo.codigo} linea={`${tubo.gas}${tubo.capacidad ? ` · ${tubo.capacidad}` : ""}`} />
      <StatusBadge estado={ESTADOS_TUBO[tubo.estado].tono} className="self-start">
        {textoEstado(tubo.estado, tubo.clienteNombre)}
      </StatusBadge>
      {censo && (
        <>
          <p role="status" className="text-cuerpo font-bold">
            Ya está cargado: no se duplica.
          </p>
          <Button tamanio="L" ancho onClick={onOtro}>
            Seguir escaneando
          </Button>
        </>
      )}
    </div>
  );
}

/** Un EAN de 12 o 13 números (los de Argentina empiezan con 779) no es una etiqueta de tubo (QA 18/12, F-08). */
function pareceDeProducto(codigo: string): boolean {
  return /^\d{12,13}$/.test(codigo) || /^779\d{5,10}$/.test(codigo);
}
