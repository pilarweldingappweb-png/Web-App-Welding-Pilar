"use client";

import { useId, useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/cn";

type CampoProps = Omit<ComponentProps<"input">, "className"> & {
  etiqueta: string;
  /** Mensaje de error del campo (marca el borde en rojo y lo anuncia). */
  error?: string;
  /** Texto chico de ayuda debajo. */
  ayuda?: string;
  /** La etiqueta queda solo para el lector de pantalla (cuando el título del paso ya la muestra). */
  etiquetaOculta?: boolean;
  className?: string;
};

/** Campo de texto de 56 px con etiqueta visible arriba y error abajo (§5.4, §11). */
// Sin autoComplete explícito, "off": que el gestor de contraseñas no se meta en campos que no son de entrar (guía de Vercel).
export function Campo({ etiqueta, error, ayuda, etiquetaOculta = false, className, type = "text", id, autoComplete = "off", ...resto }: CampoProps) {
  const idAuto = useId();
  const idCampo = id ?? idAuto;
  const idMensaje = `${idCampo}-mensaje`;
  const esContrasena = type === "password";
  const [visible, setVisible] = useState(false);

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={idCampo} className={cn("text-cuerpo font-bold", etiquetaOculta && "sr-only")}>
        {etiqueta}
      </label>
      <div className="relative">
        <input
          id={idCampo}
          type={esContrasena && visible ? "text" : type}
          autoComplete={autoComplete}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || ayuda ? idMensaje : undefined}
          className={cn(
            "h-14 w-full min-w-0 rounded-campo border-[1.5px] bg-tarjeta px-4 text-cuerpo-l text-tinta",
            "placeholder:text-tinta-suave",
            error ? "border-peligro" : "border-borde-campo focus:border-marca",
            esContrasena && "pr-28",
          )}
          {...resto}
        />
        {esContrasena && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-pressed={visible}
            className="absolute top-1 right-1 bottom-1 flex items-center gap-1.5 rounded-boton-s bg-tarjeta px-3 text-boton-s font-bold text-tinta-media hover:bg-hover"
          >
            {visible ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
            {visible ? "Ocultar" : "Mostrar"}
          </button>
        )}
      </div>
      {error ? (
        <p id={idMensaje} role="alert" className="text-secundario font-bold text-peligro-texto [.pantalla-oscura_&]:text-peligro-claro">
          {error}
        </p>
      ) : ayuda ? (
        <p id={idMensaje} className="text-secundario text-tinta-media">
          {ayuda}
        </p>
      ) : null}
    </div>
  );
}
