"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, CircleAlert, Keyboard, X } from "lucide-react";
import { Camara, type EstadoCamara } from "@/components/features/escaneo/Camara";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { LinkTextButton } from "@/components/ui/LinkText";
import { NumberKeypad } from "@/components/ui/NumberKeypad";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { normalizarCodigo } from "@/lib/codigo";
import { mensajeDeError } from "@/lib/errores";
import { ESTADOS_TUBO, textoEstado, type EstadoTubo } from "@/lib/estados";
import { supabaseNavegador } from "@/lib/supabase/navegador";

type Props = { esDuenio: boolean; visita: string | null; cliente: string | null; censo: boolean };

type Tubo = {
  id: string;
  codigo: string;
  gas: string;
  capacidad: string | null;
  estado: EstadoTubo;
  cliente_nombre: string | null;
};

type Resultado =
  | { tipo: "encontrado"; tubo: Tubo }
  | { tipo: "no-existe"; codigo: string }
  | { tipo: "error"; mensaje: string };

/** Escanear (§9.4): cámara, lectura, tarjeta del tubo y entrada manual del número grabado. */
export function EscanearCliente({ esDuenio, visita, cliente, censo }: Props) {
  const router = useRouter();
  const [estadoCamara, setEstadoCamara] = useState<EstadoCamara>("iniciando");
  const [segundos, setSegundos] = useState(0);
  const [buscando, setBuscando] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [manual, setManual] = useState(false);

  // Next conserva la pantalla al navegar (Activity): al volver a mostrarse, arranca de cero.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setResultado(null);
    setManual(false);
    setSegundos(0);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [visita, cliente, censo]);

  const contexto = new URLSearchParams();
  if (visita) contexto.set("visita", visita);
  if (cliente) contexto.set("cliente", cliente);
  const sufijo = contexto.size ? `?${contexto}` : "";

  const buscar = useCallback(async (texto: string) => {
    const codigo = normalizarCodigo(texto);
    if (!codigo) return;
    setBuscando(true);
    setManual(false);
    try {
      const { data, error } = await supabaseNavegador().rpc("buscar_tubo", { p_texto: codigo });
      if (error) throw error;
      const tubo = data?.[0];
      setResultado(
        tubo
          ? {
              tipo: "encontrado",
              tubo: {
                id: tubo.id,
                codigo: tubo.codigo,
                gas: tubo.gas,
                capacidad: tubo.capacidad,
                estado: tubo.estado,
                cliente_nombre: tubo.cliente_nombre,
              },
            }
          : { tipo: "no-existe", codigo },
      );
    } catch (e) {
      setResultado({ tipo: "error", mensaje: mensajeDeError(e) });
    } finally {
      setBuscando(false);
    }
  }, []);

  function cerrar() {
    if (visita) router.push(`/visita/${visita}`);
    else if (censo) router.push("/tubos");
    else router.push("/");
  }

  function seguirEscaneando() {
    setResultado(null);
    setSegundos(0);
  }

  const sinCamara = estadoCamara === "sin-permiso" || estadoCamara === "sin-camara";
  const pausada = resultado !== null || manual || buscando;

  return (
    <div className="superficie-oscura fixed inset-0 z-50 flex flex-col bg-tinta text-blanco">
      {!sinCamara && <Camara pausada={pausada} onLeido={buscar} onEstado={setEstadoCamara} onSegundos={setSegundos} />}

      <div className="relative z-10 flex flex-col items-center gap-4 px-5 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="flex w-full items-center justify-between">
          <button
            type="button"
            onClick={cerrar}
            className="flex min-h-12 items-center gap-2 rounded-full bg-tinta/70 px-4 text-boton-s font-bold"
          >
            <X aria-hidden className="size-6" />
            Cerrar
          </button>
        </div>
        <h1 className="max-w-80 text-center text-h2 text-balance">
          {censo ? "Modo censo: escaneá un tubo para darlo de alta" : "Apuntá a la etiqueta con código de barras"}
        </h1>
        {!sinCamara && !resultado && segundos >= 4 && (
          <p role="status" className="rounded-full bg-tinta/80 px-4 py-2 text-cuerpo font-bold">
            Acercate a un palmo de la etiqueta
          </p>
        )}
      </div>

      {sinCamara && (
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
          <Button tamanio="L" ancho icono={<Keyboard aria-hidden />} onClick={() => setManual(true)}>
            Escribir el número grabado
          </Button>
        </div>
      )}

      <div className="relative z-10 mt-auto px-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
        {resultado ? (
          <TarjetaResultado
            resultado={resultado}
            esDuenio={esDuenio}
            censo={censo}
            onSeguir={(t) => router.push(`/tubos/${t.id}/accion${sufijo}`)}
            onAlta={(codigo) =>
              router.push(`/tubos/nuevo?codigo=${encodeURIComponent(codigo)}${censo ? "&censo=1" : ""}`)
            }
            onOtro={seguirEscaneando}
          />
        ) : (
          !sinCamara && (
            <div className="flex flex-col items-center gap-2 rounded-tarjeta bg-tarjeta p-4 text-tinta">
              {segundos >= 10 && <p className="text-cuerpo font-bold">¿No lee la etiqueta?</p>}
              <LinkTextButton onClick={() => setManual(true)} icono={<Keyboard aria-hidden />}>
                No lee: escribir el número grabado
              </LinkTextButton>
            </div>
          )
        )}
      </div>

      <EntradaManual abierta={manual} onCerrar={() => setManual(false)} onBuscar={buscar} buscando={buscando} />
    </div>
  );
}

function TarjetaResultado({
  resultado,
  esDuenio,
  censo,
  onSeguir,
  onAlta,
  onOtro,
}: {
  resultado: Resultado;
  esDuenio: boolean;
  censo: boolean;
  onSeguir: (t: Tubo) => void;
  onAlta: (codigo: string) => void;
  onOtro: () => void;
}) {
  if (resultado.tipo === "error") {
    return (
      <div className="flex flex-col gap-3 rounded-tarjeta bg-tarjeta p-4 text-tinta">
        <p role="alert" className="text-cuerpo-l font-bold">{resultado.mensaje}</p>
        <Button tamanio="L" ancho onClick={onOtro}>Probar de nuevo</Button>
      </div>
    );
  }
  if (resultado.tipo === "no-existe") {
    return (
      <div className="flex flex-col gap-3 rounded-tarjeta bg-tarjeta p-4 text-tinta">
        <div className="flex items-center gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-alerta-bg text-alerta-texto">
            <CircleAlert aria-hidden className="size-7" />
          </span>
          <div className="min-w-0">
            <p className="codigo truncate text-h2">{resultado.codigo}</p>
            <p className="text-cuerpo text-tinta-media">
              {esDuenio ? "Este tubo no está cargado." : "Este tubo no está cargado. Avisale al dueño."}
            </p>
          </div>
        </div>
        {esDuenio && (
          <Button tamanio="L" ancho onClick={() => onAlta(resultado.codigo)}>
            Dar de alta este tubo
          </Button>
        )}
        <Button variante="outline" tamanio="M" ancho onClick={onOtro}>
          Escanear otro
        </Button>
      </div>
    );
  }
  const { tubo } = resultado;
  return (
    <div className="flex flex-col gap-3 rounded-tarjeta bg-tarjeta p-4 text-tinta">
      <div className="flex items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-ok text-blanco">
          <Check aria-hidden className="size-7" strokeWidth={3} />
        </span>
        <div className="min-w-0">
          <p className="codigo truncate text-h2">{tubo.codigo}</p>
          <p className="text-cuerpo text-tinta-media">
            {tubo.gas}
            {tubo.capacidad ? ` · ${tubo.capacidad}` : ""}
          </p>
        </div>
      </div>
      <StatusBadge estado={ESTADOS_TUBO[tubo.estado].tono} className="self-start">
        {textoEstado(tubo.estado, tubo.cliente_nombre)}
      </StatusBadge>
      {censo ? (
        <>
          <p role="status" className="text-cuerpo font-bold">Ya está cargado: no se duplica.</p>
          <Button tamanio="L" ancho onClick={onOtro}>Seguir escaneando</Button>
        </>
      ) : (
        <>
          <Button tamanio="L" ancho iconoFinal={<ArrowRight aria-hidden />} onClick={() => onSeguir(tubo)}>
            Seguir
          </Button>
          <LinkTextButton onClick={onOtro} className="self-center">No es este: escanear otro</LinkTextButton>
        </>
      )}
    </div>
  );
}

function EntradaManual({
  abierta,
  onCerrar,
  onBuscar,
  buscando,
}: {
  abierta: boolean;
  onCerrar: () => void;
  onBuscar: (texto: string) => void;
  buscando: boolean;
}) {
  const [numero, setNumero] = useState("");
  const [conLetras, setConLetras] = useState(false);

  return (
    <BottomSheet abierto={abierta} onCerrar={onCerrar} titulo="Escribí el número grabado">
      <div className="flex flex-col gap-4 text-tinta">
        <p className="text-cuerpo text-tinta-media">Está en la chapita del metal, por ejemplo 1130291.</p>
        {conLetras ? (
          <Campo
            etiqueta="Código del tubo"
            value={numero}
            onChange={(e) => setNumero(e.target.value)}
            autoCapitalize="characters"
            autoComplete="off"
            autoFocus
          />
        ) : (
          <>
            <output
              aria-live="polite"
              aria-label="Número escrito"
              className="codigo flex min-h-16 items-center justify-center rounded-boton-m border-[1.5px] border-tinta bg-tarjeta px-4 text-[2rem] font-extrabold tracking-wider"
            >
              {numero || <span className="text-tinta-suave">· · · · · · ·</span>}
            </output>
            <NumberKeypad
              onDigito={(d) => setNumero((n) => (n.length < 14 ? n + d : n))}
              onBorrar={() => setNumero((n) => n.slice(0, -1))}
            />
          </>
        )}
        <Button
          tamanio="L"
          ancho
          disabled={!numero.trim()}
          procesando={buscando}
          onClick={() => {
            onBuscar(numero);
            setNumero("");
          }}
        >
          Buscar tubo
        </Button>
        <LinkTextButton className="self-center" onClick={() => setConLetras((v) => !v)}>
          {conLetras ? "Volver al teclado de números" : "¿Tiene letras? Escribí el código completo"}
        </LinkTextButton>
      </div>
    </BottomSheet>
  );
}
