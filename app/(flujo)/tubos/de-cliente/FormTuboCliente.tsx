"use client";

import { useRef, useState } from "react";
import { CircleCheck } from "lucide-react";
import { useAlMostrar } from "@/components/features/escaneo/useAlMostrar";
import { ActionBar } from "@/components/ui/ActionBar";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button, ButtonLink, claseOpcion } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ElegirDeLista, type OpcionCliente } from "@/components/ui/ElegirDeLista";
import { LinkTextButton } from "@/components/ui/LinkText";
import { codigoDeError, detalleDeError, mensajeDeError } from "@/lib/errores";
import { errorDeCapacidad, esquemaTuboCliente, textoCapacidad, unidadDeGas, type DatosTuboCliente } from "@/lib/esquemas-tubo";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { CampoCapacidad } from "../CampoCapacidad";

type Props = {
  gases: { id: string; nombre: string }[];
  clientes: OpcionCliente[];
  /** Con una visita abierta, al terminar se vuelve a ella y el tubo se suma solo. */
  visita: { id: string; clienteId: string } | null;
  numeroInicial: string;
};
type Errores = Partial<Record<keyof DatosTuboCliente, string>>;

const LUGARES = [
  ["cliente", "Lo tiene el cliente"],
  ["galpon_vacio", "Vacío, en el galpón"],
  ["galpon_lleno", "Lleno, en el galpón"],
] as const;

export function FormTuboCliente({ gases, clientes, visita, numeroInicial }: Props) {
  const vacio: DatosTuboCliente = { clienteId: visita?.clienteId ?? "", numero: numeroInicial, gasId: "", capacidad: "", phUltima: "", estado: visita ? "cliente" : "galpon_vacio" };
  const [datos, setDatos] = useState(vacio);
  const [noSabe, setNoSabe] = useState(false);
  const [errores, setErrores] = useState<Errores>({});
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [duda, setDuda] = useState<string | null>(null);
  const [hecho, setHecho] = useState<{ codigo: string; conNumero: boolean } | null>(null);
  // Un reintento sin señal no carga dos veces el mismo tubo.
  const clave = useRef<string | null>(null);

  // Next conserva la pantalla al navegar: al volver a entrar no puede quedar el "Listo" del tubo anterior.
  useAlMostrar(() => {
    if (!hecho) return;
    clave.current = null;
    setHecho(null);
    setDatos(vacio);
    setNoSabe(false);
  });

  function cambiar<K extends keyof DatosTuboCliente>(k: K, v: DatosTuboCliente[K]) {
    clave.current = null;
    setDatos((d) => ({ ...d, [k]: v }));
    setErrores((e) => ({ ...e, [k]: undefined }));
  }

  const unidad = unidadDeGas(gases.find((g) => g.id === datos.gasId)?.nombre);

  async function guardar(confirmado = false) {
    if (guardando) return;
    const r = esquemaTuboCliente.safeParse(datos);
    const faltaCapacidad = errorDeCapacidad(datos.capacidad, noSabe, unidad);
    if (!r.success || faltaCapacidad) {
      const e: Errores = { capacidad: faltaCapacidad };
      for (const p of r.error?.issues ?? []) e[p.path[0] as keyof DatosTuboCliente] ??= p.message;
      setErrores(e);
      setError("Faltan datos: revisá lo marcado en rojo.");
      return;
    }
    const d = r.data;
    clave.current ??= crypto.randomUUID();
    setGuardando(true);
    setError(null);
    try {
      const { data, error: e } = await supabaseNavegador().rpc("alta_tubo_cliente", {
        p_cliente: d.clienteId,
        p_gas: d.gasId,
        p_numero: d.numero || undefined,
        p_capacidad: textoCapacidad(d.capacidad, unidad),
        p_ph_ultima: d.phUltima || undefined,
        p_estado: d.estado,
        p_confirmado: confirmado,
        p_idempotency: clave.current,
      });
      if (e) throw e;
      const codigo = typeof data === "object" && data !== null && "codigo" in data ? String(data.codigo) : "";
      setHecho({ codigo, conNumero: d.numero !== "" });
      window.scrollTo(0, 0);
    } catch (e) {
      const codigo = codigoDeError(e);
      if (codigo === "requiere_confirmacion") setDuda(detalleDeError(e) ?? mensajeDeError(e));
      else setError(codigo === "duplicado" ? "Ese cliente ya tiene cargado un tubo con ese número." : mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  }

  if (hecho) {
    const q = new URLSearchParams();
    if (visita) q.set("visita", visita.id);
    q.set("codigo", hecho.codigo);
    return (
      <div className="flex flex-col gap-5">
        <div role="status" className="flex items-center gap-3 rounded-tarjeta bg-ok-bg p-5 text-ok-texto">
          <CircleCheck aria-hidden className="size-8 shrink-0" />
          <div className="min-w-0">
            <p className="text-cuerpo-l font-bold">Listo, quedó cargado como</p>
            <p className="codigo text-display [overflow-wrap:anywhere]">{hecho.codigo}</p>
          </div>
        </div>
        <p className="text-cuerpo-l">
          {hecho.conNumero ? "La próxima vez lo encontrás escribiendo su número." : `No tiene número: escribile ${hecho.codigo} con fibrón al tubo, así la próxima vez lo encontrás.`}
        </p>
        <ButtonLink href={`/escanear?${q}`} tamanio="L" ancho>
          {visita ? "Seguir con la entrega" : "Registrar un movimiento"}
        </ButtonLink>
        <LinkTextButton
          className="self-start"
          onClick={() => {
            clave.current = null;
            setHecho(null);
            // La capacidad es de cada tubo: se vuelve a preguntar.
            setDatos({ ...datos, numero: "", capacidad: "" });
            setNoSabe(false);
          }}
        >
          Cargar otro tubo de este cliente
        </LinkTextButton>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-6">
      <p className="text-cuerpo text-tinta-media">Para los tubos que no son nuestros. No pagan alquiler.</p>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-cuerpo font-bold">¿De qué cliente es?</legend>
        <ElegirDeLista clientes={clientes} elegido={datos.clienteId || null} onElegir={(id) => cambiar("clienteId", id ?? "")} error={errores.clienteId} />
      </fieldset>
      <Campo
        etiqueta="Número grabado (si tiene)"
        value={datos.numero}
        onChange={(e) => cambiar("numero", e.target.value)}
        error={errores.numero}
        ayuda="¿No tiene o no se lee? Dejalo vacío y la app le pone uno."
        autoCapitalize="characters"
        className="[&_input]:codigo"
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-cuerpo font-bold">Gas</legend>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-2.5">
          {gases.map((g) => (
            <button key={g.id} type="button" aria-pressed={datos.gasId === g.id} onClick={() => cambiar("gasId", g.id)} className={claseOpcion(datos.gasId === g.id)}>
              {g.nombre}
            </button>
          ))}
        </div>
        {errores.gasId && (
          <p role="alert" className="text-secundario font-bold text-peligro-texto">
            {errores.gasId}
          </p>
        )}
      </fieldset>
      <CampoCapacidad
        unidad={unidad}
        valor={datos.capacidad}
        noSabe={noSabe}
        error={errores.capacidad}
        onCambiar={(v, ns) => {
          cambiar("capacidad", v);
          setNoSabe(ns);
        }}
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-cuerpo font-bold">¿Dónde está ahora?</legend>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11.5rem),1fr))] gap-2.5">
          {LUGARES.map(([valor, t]) => (
            <button key={valor} type="button" aria-pressed={datos.estado === valor} onClick={() => cambiar("estado", valor)} className={claseOpcion(datos.estado === valor)}>
              {t}
            </button>
          ))}
        </div>
      </fieldset>
      <Campo
        etiqueta="Última prueba hidráulica (opcional)"
        type="date"
        value={datos.phUltima}
        error={errores.phUltima}
        ayuda="Si la cargás, la app te avisa cuando se vence."
        onChange={(e) => cambiar("phUltima", e.target.value)}
      />
      {error && (
        <div role="alert">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}
      <ActionBar>
        <Button tamanio="L" ancho procesando={guardando} onClick={() => void guardar()}>
          Guardar tubo
        </Button>
      </ActionBar>
      <ConfirmDialog
        abierto={duda !== null}
        titulo="¿Seguís?"
        mensaje={duda ?? ""}
        textoConfirmar="Sí, es del cliente"
        onCancelar={() => setDuda(null)}
        onConfirmar={() => {
          setDuda(null);
          void guardar(true);
        }}
      />
    </div>
  );
}
