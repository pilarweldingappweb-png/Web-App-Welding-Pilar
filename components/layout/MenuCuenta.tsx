"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Banknote, Cylinder, FlaskConical, LogOut, Menu, Route, Settings } from "lucide-react";
import { cerrarSesion } from "@/app/(auth)/acciones";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { COOKIE_DESBLOQUEO, MARCA_APERTURA } from "@/lib/clave";
import { cn } from "@/lib/cn";

type Props = { nombre: string; esDuenio: boolean; claro?: boolean; className?: string };

const PANTALLAS_DUENIO = [
  { href: "/tubos", texto: "Tubos", Icono: Cylinder },
  { href: "/cobros", texto: "Cobros", Icono: Banknote },
  { href: "/recorrido", texto: "Recorrido", Icono: Route },
  { href: "/tandas", texto: "Tandas", Icono: FlaskConical },
  { href: "/configuracion", texto: "Configuración", Icono: Settings },
] as const;

/**
 * Menú de la cuenta: las pantallas del dueño que no están en el menú de abajo (Tubos, Cobros,
 * Recorrido, Tandas y Configuración) y Cerrar sesión (prueba 1.6).
 * En el celu se abre desde el encabezado; en la compu, desde la barra de arriba.
 */
export function MenuCuenta({ nombre, esDuenio, claro = false, className }: Props) {
  const router = useRouter();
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
      router.replace("/login?motivo=salir");
      router.refresh();
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className={cn(
          "flex min-h-12 items-center gap-2 rounded-boton-s px-3 text-boton-s font-bold",
          claro ? "bg-blanco/10 text-blanco hover:bg-blanco/20" : "border border-borde shadow-tarjeta bg-tarjeta text-tinta hover:bg-hover",
          className,
        )}
      >
        <Menu aria-hidden className="size-5.5" strokeWidth={2.4} />
        Menú
      </button>
      <BottomSheet abierto={abierto} onCerrar={() => setAbierto(false)} titulo={`Hola, ${nombre}`}>
        <div className="flex flex-col gap-3">
          {esDuenio && (
            <nav aria-label="Más pantallas" className="grid grid-cols-2 gap-3">
              {PANTALLAS_DUENIO.map(({ href, texto, Icono }) => (
                <ButtonLink key={href} href={href} replace variante="outline" tamanio="L" ancho icono={<Icono aria-hidden />} onClick={() => setAbierto(false)} className={href === "/configuracion" ? "col-span-2" : undefined}>
                  {texto}
                </ButtonLink>
              ))}
            </nav>
          )}
          {/* Separado y más chico que las secciones, para no tocarlo sin querer (QA 14/12). */}
          <div className="mt-4 flex justify-center border-t border-divisor pt-4">
            <Button
              variante="outline"
              tamanio="S"
              icono={<LogOut aria-hidden />}
              onClick={() => {
                setAbierto(false);
                setConfirmar(true);
              }}
            >
              Cerrar sesión
            </Button>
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
