"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { esquemaLogin, type DatosLogin } from "@/lib/acceso";
import { mensajeDeError } from "@/lib/errores";
import { iniciarSesion } from "../acciones";

export type AvisoLogin = { texto: string; tono: "info" | "alerta" };

export function FormLogin({ aviso, volver }: { aviso?: AvisoLogin; volver: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  // El aviso de arriba ("Cerraste la sesión") se va apenas empezás a escribir (rediseño 18/12).
  const [escribiendo, setEscribiendo] = useState(false);
  // Hasta que carga el JavaScript el botón no responde: así el formulario nunca se manda solo
  // y la contraseña no puede terminar en la dirección.
  const [listo, setListo] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setListo(true), []);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DatosLogin>({
    resolver: zodResolver(esquemaLogin),
    defaultValues: { usuario: "", contrasena: "" },
  });

  async function enviar(datos: DatosLogin) {
    setError(null);
    try {
      const r = await iniciarSesion(datos);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      const destino = volver === "/" ? "/clave" : `/clave?volver=${encodeURIComponent(volver)}`;
      router.replace(destino);
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }

  return (
    <form method="post" onSubmit={handleSubmit(enviar)} onInput={() => setEscribiendo(true)} noValidate className="flex flex-col gap-5">
      {aviso && !error && !escribiendo && (
        <div role="status">
          {aviso.tono === "info" ? <AlertRow tono="oscura" icono={<Info aria-hidden />} titulo={aviso.texto} /> : <AlertRow tono="alerta" titulo={aviso.texto} />}
        </div>
      )}
      {error && (
        <div role="alert">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}
      <Campo
        etiqueta="Mail o usuario"
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        inputMode="email"
        error={errors.usuario?.message}
        {...register("usuario")}
      />
      <Campo
        etiqueta="Contraseña"
        type="password"
        autoComplete="current-password"
        error={errors.contrasena?.message}
        {...register("contrasena")}
      />
      <Button type="submit" tamanio="L" ancho procesando={isSubmitting} disabled={!listo}>
        Entrar
      </Button>
      <p className="text-secundario text-tinta-media">
        ¿Te olvidaste la contraseña? Si sos empleado, pedile una nueva al dueño.
      </p>
      <Link href="/recuperar" className="inline-flex min-h-12 items-center self-start text-cuerpo font-bold underline underline-offset-4">
        Soy el dueño y me olvidé la contraseña
      </Link>
    </form>
  );
}
