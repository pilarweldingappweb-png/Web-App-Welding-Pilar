"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, CircleAlert, Keyboard, X } from "lucide-react";
import { Camara, type EstadoCamara } from "@/components/features/escaneo/Camara";
import { EntradaManual } from "@/components/features/escaneo/EntradaManual";
import { useAlMostrar } from "@/components/features/escaneo/useAlMostrar";
import { useLectorTeclado } from "@/components/features/escaneo/useLectorTeclado";
import { Button } from "@/components/ui/Button";
import { LinkTextButton } from "@/components/ui/LinkText";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { normalizarCodigo } from "@/lib/codigo";
import { mensajeDeError } from "@/lib/errores";
import { ESTADOS_TUBO, textoEstado, type EstadoTubo } from "@/lib/estados";
import { supabaseNavegador } from "@/lib/supabase/navegador";

type Props = {
  esDuenio: boolean;
  visita: string | null;
  cliente: string | null;
  censo: boolean;
  /** /escanear?debug=1, solo dueño: diagnóstico del escáner (QA 14/12). */
  diagnostico?: boolean;
};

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
export function EscanearCliente({ esDuenio, visita, cliente, censo, diagnostico = false }: Props) {
  const router = useRouter();
  const [estadoCamara, setEstadoCamara] = useState<EstadoCamara>("iniciando");
  const [segundos, setSegundos] = useState(0);
  const [buscando, setBuscando] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [manual, setManual] = useState(false);

  // Next conserva la pantalla al navegar (Activity): al volver a mostrarse, arranca de cero.
  useAlMostrar(() => {
    setResultado(null);
    setManual(false);
    setSegundos(0);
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
    // iPhone: después de escribir con el teclado, la vista puede quedar corrida; esta pantalla no se mueve.
    window.setTimeout(() => window.scrollTo(0, 0), 50);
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
  // Lector de códigos USB o Bluetooth: escribe el código y manda Enter.
  useLectorTeclado(buscar, !manual && !resultado && !buscando);

  return (
    <div className="superficie-oscura fixed inset-0 z-50 flex flex-col bg-tinta text-blanco">
      {!sinCamara && <Camara pausada={pausada} onLeido={buscar} onEstado={setEstadoCamara} onSegundos={setSegundos} diagnostico={diagnostico} />}

      <div className="relative z-10 flex flex-col items-center gap-4 px-5 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="flex w-full items-center justify-between">
          <button
            type="button"
            onClick={cerrar}
            className="flex min-h-12 items-center gap-2 rounded-full bg-tinta px-4 text-boton-s font-bold"
          >
            <X aria-hidden className="size-6" />
            Cerrar
          </button>
        </div>
        <h1 className="max-w-80 text-center text-h2 text-balance">
          {censo ? "Modo censo: escaneá un tubo para darlo de alta" : "Apuntá a la etiqueta con código de barras"}
        </h1>
        {estadoCamara === "iniciando" && !resultado && (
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
            <p className="codigo text-h2 [overflow-wrap:anywhere]">{resultado.codigo}</p>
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
          <p className="codigo text-h2 [overflow-wrap:anywhere]">{tubo.codigo}</p>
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
