"use client";

import { useState } from "react";
import { Banknote, Cylinder, FlaskConical, LogOut, Menu, Route, Settings } from "lucide-react";
import { cerrarSesion } from "@/app/(auth)/acciones";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { LinkTextButton } from "@/components/ui/LinkText";
import { ListRow } from "@/components/ui/ListRow";
import { RowGroup } from "@/components/ui/StatusRow";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { COOKIE_DESBLOQUEO, MARCA_APERTURA } from "@/lib/clave";
import { cn } from "@/lib/cn";

type Props = { nombre: string; esDuenio: boolean; claro?: boolean; className?: string };

const PANTALLAS_DUENIO = [
  { href: "/tubos", texto: "Tubos", Icono: Cylinder },
  { href: "/cobros", texto: "Cobros", Icono: Banknote },
  { href: "/mapa?ver=recorrido", texto: "Recorrido", Icono: Route },
  { href: "/tandas", texto: "Tandas", Icono: FlaskConical },
  { href: "/configuracion", texto: "Configuración", Icono: Settings },
] as const;

/**
 * Menú de la cuenta: las pantallas del dueño que no están en el menú de abajo (Tubos, Cobros,
 * Recorrido, Tandas y Configuración) y Cerrar sesión (prueba 1.6).
 * En el celu se abre desde el encabezado; en la compu, desde la barra de arriba.
 */
export function MenuCuenta({ nombre, esDuenio, claro = false, className }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [saliendo, setSaliendo] = useState(false);

  async function salir() {
    setSaliendo(true);
    document.cookie = `${COOKIE_DESBLOQUEO}=; Path=/; Max-Age=0; SameSite=Lax`;
    sessionStorage.removeItem(MARCA_APERTURA);
    try {
      await cerrarSesion();
    } finally {
      // Navegación completa: no queda en memoria (ni en pantallas ocultas) nada del usuario ni de Hoy (rediseño 18/12).
      window.location.replace("/login?motivo=salir");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className={cn(
          // Taller claro: cuadrado de 48 px con el ícono en el celu; en la compu, con la palabra.
          "flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-boton-s px-3 text-boton-s font-bold",
          claro ? "bg-blanco/10 text-blanco hover:bg-blanco/20" : "border border-divisor bg-tarjeta text-tinta hover:bg-hover",
          className,
        )}
      >
        <Menu aria-hidden className="size-6" strokeWidth={2.4} />
        <span className="max-compu:sr-only">Menú</span>
      </button>
      <BottomSheet abierto={abierto} onCerrar={() => setAbierto(false)} titulo={`Hola, ${nombre}`}>
        <div className="flex flex-col gap-3">
          {esDuenio && (
            <nav aria-label="Más pantallas">
              <RowGroup>
                {PANTALLAS_DUENIO.map(({ href, texto, Icono }) => (
                  <ListRow key={href} href={href} titulo={texto} icono={<Icono />} iconoTono="neutro" replace onNavegar={() => setAbierto(false)} />
                ))}
              </RowGroup>
            </nav>
          )}
          {/* Separado y más chico que las secciones, para no tocarlo sin querer (QA 14/12). */}
          <div className="mt-2 flex justify-center pt-2">
            <LinkTextButton
              icono={<LogOut aria-hidden />}
              onClick={() => {
                setAbierto(false);
                setConfirmar(true);
              }}
            >
              Cerrar sesión
            </LinkTextButton>
          </div>
        </div>
      </BottomSheet>
      <ConfirmDialog
        abierto={confirmar}
        titulo="¿Cerrás la sesión?"
        mensaje="Para volver a entrar vas a necesitar tu mail o usuario y tu contraseña."
        textoConfirmar="Cerrar sesión"
        procesando={saliendo}
        onCancelar={() => setConfirmar(false)}
        onConfirmar={salir}
      />
    </>
  );
}
