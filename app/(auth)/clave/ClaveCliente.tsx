"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button } from "@/components/ui/Button";
import { LinkTextButton } from "@/components/ui/LinkText";
import { NumberKeypad, PinDots } from "@/components/ui/NumberKeypad";
import {
  CLAVE_ACTIVIDAD,
  COOKIE_DESBLOQUEO,
  MARCA_APERTURA,
  MAX_INTENTOS,
  borrarRegistro,
  crearRegistroClave,
  guardarRegistro,
  leerIntentos,
  leerRegistro,
  sumarIntento,
  verificarClave,
} from "@/lib/clave";
import { mensajeDeError } from "@/lib/errores";
import { cerrarSesion } from "../acciones";

type Modo = "cargando" | "ingresar" | "crear" | "confirmar";

type Props = { usuarioId: string; nombre: string; volver: string };

/** Desbloquea este dispositivo: cookie para el servidor y marca de apertura (§8.6). */
function marcarDesbloqueo(usuarioId: string) {
  const seguro = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${COOKIE_DESBLOQUEO}=${usuarioId}; Path=/; SameSite=Lax${seguro}`;
  sessionStorage.setItem(MARCA_APERTURA, "1");
  localStorage.setItem(CLAVE_ACTIVIDAD, String(Date.now()));
}

/**
 * Entrar con clave (§9.1) y crearla después del primer login (§8.6).
 * Pide la clave al abrir la app y después de 10 minutos sin uso; 5 intentos fallidos → mail de nuevo.
 */
export function ClaveCliente({ usuarioId, nombre, volver }: Props) {
  const router = useRouter();
  const [modo, setModo] = useState<Modo>("cargando");
  const [digitos, setDigitos] = useState("");
  const [primera, setPrimera] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);

  useEffect(() => {
    // localStorage solo existe en el navegador: el modo se decide al montar.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setModo(leerRegistro(localStorage, usuarioId) ? "ingresar" : "crear");
  }, [usuarioId]);

  function entrar() {
    marcarDesbloqueo(usuarioId);
    router.replace(volver);
    router.refresh();
  }

  async function salirPorIntentos() {
    borrarRegistro(localStorage, usuarioId);
    try {
      await cerrarSesion();
    } finally {
      router.replace("/login?motivo=intentos");
    }
  }

  async function confirmar() {
    if (digitos.length !== 4 || procesando) return;
    setError(null);
    setProcesando(true);
    try {
      if (modo === "crear") {
        setPrimera(digitos);
        setDigitos("");
        setModo("confirmar");
        return;
      }
      if (modo === "confirmar") {
        if (digitos !== primera) {
          setError("Las dos claves no son iguales. Empezá de nuevo.");
          setPrimera("");
          setDigitos("");
          setModo("crear");
          return;
        }
        guardarRegistro(localStorage, usuarioId, await crearRegistroClave(digitos));
        entrar();
        return;
      }
      // Ingresar
      const registro = leerRegistro(localStorage, usuarioId);
      if (!registro) {
        setModo("crear");
        setDigitos("");
        return;
      }
      if (await verificarClave(digitos, registro)) {
        guardarRegistro(localStorage, usuarioId, registro);
        entrar();
        return;
      }
      const intentos = sumarIntento(localStorage, usuarioId);
      setDigitos("");
      if (intentos >= MAX_INTENTOS) {
        await salirPorIntentos();
        return;
      }
      const quedan = MAX_INTENTOS - intentos;
      setError(
        quedan === 1
          ? "Esa no es tu clave. Te queda 1 intento: si fallás, vas a tener que entrar con tu mail."
          : `Esa no es tu clave. Te quedan ${quedan} intentos.`,
      );
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setProcesando(false);
    }
  }

  /** Otro usuario en este celu (QA 14/12): sale sin borrar la clave de este, que la sigue teniendo. */
  async function otraCuenta() {
    try {
      await cerrarSesion();
    } finally {
      router.replace("/login");
    }
  }

  async function meOlvide() {
    borrarRegistro(localStorage, usuarioId);
    try {
      await cerrarSesion();
    } finally {
      router.replace("/login?motivo=olvido");
    }
  }

  const titulo =
    modo === "crear" ? "Creá tu clave." : modo === "confirmar" ? "Repetí la clave." : `Hola, ${nombre}.`;
  const bajada =
    modo === "crear"
      ? `Hola, ${nombre}. Elegí 4 números para entrar más rápido desde este celu.`
      : modo === "confirmar"
        ? "Poné los mismos 4 números otra vez."
        : "Poné tu clave de 4 números.";
  const textoBoton = modo === "crear" ? "Seguir" : modo === "confirmar" ? "Guardar clave" : "Entrar";
  const intentosPrevios = modo === "ingresar" ? leerIntentosSeguro(usuarioId) : 0;

  return (
    // En pantallas bajas (375 × 667, 448 × 535) todo entra sin scroll: menos aire y teclas más bajas (QA 14/12).
    <div className="flex flex-1 flex-col gap-5 [@media(max-height:760px)]:gap-3">
      <div className="flex flex-col items-center gap-1.5 text-center [@media(max-height:760px)]:gap-0.5">
        <h1 className="text-display [@media(max-height:600px)]:text-cifra">{titulo}</h1>
        <p className="max-w-[22rem] text-cuerpo text-sobre-oscuro-suave">{bajada}</p>
      </div>

      <PinDots claro cantidad={digitos.length} />

      <div aria-live="polite" className="min-h-0">
        {error ? (
          <AlertRow tono="peligro" titulo={error} />
        ) : intentosPrevios > 0 ? (
          <AlertRow tono="alerta" titulo={`Llevás ${intentosPrevios} intentos fallidos de ${MAX_INTENTOS}.`} />
        ) : null}
      </div>

      <NumberKeypad
        redondo
        deshabilitado={modo === "cargando" || procesando}
        onDigito={(d) => {
          setError(null);
          setDigitos((actual) => (actual.length < 4 ? actual + d : actual));
        }}
        onBorrar={() => setDigitos((actual) => actual.slice(0, -1))}
      />

      {digitos.length === 4 && (
        <Button tamanio="L" ancho procesando={procesando} onClick={confirmar}>
          {textoBoton}
        </Button>
      )}

      <div className="mt-auto flex flex-col items-center gap-2 pt-4 text-center [@media(max-height:760px)]:gap-0 [@media(max-height:760px)]:pt-1">
        {modo === "ingresar" && <LinkTextButton tono="claro" onClick={meOlvide}>Me olvidé la clave</LinkTextButton>}
        {modo !== "cargando" && <LinkTextButton tono="claro" onClick={otraCuenta}>{`¿No sos ${nombre.split(" ")[0]}? Entrar con otra cuenta`}</LinkTextButton>}
        <p className="text-secundario text-sobre-oscuro-suave [@media(max-height:760px)]:hidden">
          Este celu queda recordado. La clave se pide al abrir la app y después de 10 minutos sin usarla.
        </p>
      </div>
    </div>
  );
}

function leerIntentosSeguro(usuarioId: string): number {
  if (typeof window === "undefined") return 0;
  return leerIntentos(localStorage, usuarioId);
}
