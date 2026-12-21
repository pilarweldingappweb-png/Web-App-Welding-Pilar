"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, FlaskConical, LogOut, Settings } from "lucide-react";
import { cerrarSesion } from "@/app/(auth)/acciones";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { COOKIE_DESBLOQUEO, MARCA_APERTURA } from "@/lib/clave";
import { cn } from "@/lib/cn";

type Props = { nombre: string; iniciales: string; esDuenio: boolean };

/**
 * Compu (rediseño 18/12): el menú de la cuenta es un desplegable con las iniciales ("RB ▾"): Tandas,
 * Configuración y Cerrar sesión. Las secciones de todos los días están en la barra.
 */
export function MenuCuentaDesplegable({ nombre, iniciales, esDuenio }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const idMenu = useId();

  useEffect(() => {
    if (!abierto) return;
    function fuera(e: PointerEvent) {
      if (!caja.current?.contains(e.target as Node)) setAbierto(false);
    }
    function tecla(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setAbierto(false);
        boton.current?.focus();
      }
    }
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  async function salir() {
    setSaliendo(true);
    document.cookie = `${COOKIE_DESBLOQUEO}=; Path=/; Max-Age=0; SameSite=Lax`;
    sessionStorage.removeItem(MARCA_APERTURA);
    try {
      await cerrarSesion();
    } finally {
      window.location.replace("/login?motivo=salir");
    }
  }

  const item = "flex min-h-12 w-full items-center gap-3 rounded-boton-s px-3 text-left text-cuerpo font-bold text-tinta hover:bg-hover active:bg-hover";
  return (
    <div ref={caja} className="relative">
      <button
        ref={boton}
        type="button"
        aria-expanded={abierto}
        aria-controls={idMenu}
        aria-label={`Menú de ${nombre}`}
        onClick={() => setAbierto((a) => !a)}
        className="flex min-h-12 items-center gap-1.5 rounded-full border border-divisor bg-tarjeta py-1 pr-2.5 pl-1 text-tinta hover:bg-hover active:bg-hover"
      >
        <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-marca-oscuro text-boton-s font-bold text-blanco">
          {iniciales}
        </span>
        {/* Con la palabra: solo "RP ▾" no decía que ahí están Tandas, Configuración y Cerrar sesión (auditoría UX 20/12). */}
        <span className="pl-1 text-boton-s font-bold">Menú</span>
        <ChevronDown aria-hidden className={cn("size-5 transition-transform motion-reduce:transition-none", abierto && "rotate-180")} />
      </button>
      {abierto && (
        <div id={idMenu} className="absolute top-full right-0 z-50 mt-2 w-64 rounded-tarjeta border border-divisor bg-tarjeta p-2 shadow-[0_0.5rem_1.5rem_rgb(27_29_26/0.16)]">
          <p className="px-3 pt-1 pb-2 text-secundario text-tinta-suave">Hola, {nombre}</p>
          <nav aria-label="Más pantallas" className="flex flex-col">
            {esDuenio && (
              <>
                <Link href="/tandas" className={item} onClick={() => setAbierto(false)}>
                  <FlaskConical aria-hidden className="size-5 text-tinta-media" />
                  Tandas
                </Link>
                <Link href="/configuracion" className={item} onClick={() => setAbierto(false)}>
                  <Settings aria-hidden className="size-5 text-tinta-media" />
                  Configuración
                </Link>
              </>
            )}
          </nav>
          <div className="mt-1 border-t border-divisor pt-1">
            <button
              type="button"
              className={item}
              onClick={() => {
                setAbierto(false);
                setConfirmar(true);
              }}
            >
              <LogOut aria-hidden className="size-5 text-tinta-media" />
              Cerrar sesión
            </button>
          </div>
        </div>
      )}
      <ConfirmDialog
        abierto={confirmar}
        titulo="¿Cerrás la sesión?"
        mensaje="Para volver a entrar vas a necesitar tu mail o usuario y tu contraseña."
        textoConfirmar="Cerrar sesión"
        procesando={saliendo}
        onCancelar={() => setConfirmar(false)}
        onConfirmar={salir}
      />
    </div>
  );
}
