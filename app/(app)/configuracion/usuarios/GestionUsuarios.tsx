"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, UserPlus, UserRound } from "lucide-react";
import { AlertRow } from "@/components/ui/AlertRow";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ListGroup, ListRow } from "@/components/ui/ListRow";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { esquemaUsuarioNuevo, type DatosUsuarioNuevo } from "@/lib/acceso";
import { mensajeDeError } from "@/lib/errores";
import { cambiarActivo, cambiarContrasena, crearEmpleado } from "./acciones";

export type UsuarioFila = {
  id: string;
  nombre: string;
  usuario: string | null;
  rol: "duenio" | "empleado";
  activo: boolean;
};

export function GestionUsuarios({ usuarios }: { usuarios: UsuarioFila[] }) {
  const [elegido, setElegido] = useState<UsuarioFila | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <ListGroup>
        {usuarios.map((u) => (
          <ListRow
            key={u.id}
            icono={<UserRound />}
            iconoTono={u.activo ? "info" : "neutro"}
            titulo={u.nombre}
            bajada={u.rol === "duenio" ? "Dueño · entra con su mail" : `Empleado · usuario «${u.usuario ?? ""}»`}
            extra={!u.activo ? <StatusBadge estado="neutro">Desactivado</StatusBadge> : undefined}
            onClick={u.rol === "empleado" ? () => setElegido(u) : undefined}
          />
        ))}
      </ListGroup>

      <FormNuevoEmpleado />

      {elegido && <OpcionesEmpleado usuario={elegido} onCerrar={() => setElegido(null)} />}
    </div>
  );
}

function FormNuevoEmpleado() {
  const router = useRouter();
  const { mostrar } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setListo(true), []);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DatosUsuarioNuevo>({
    resolver: zodResolver(esquemaUsuarioNuevo),
    defaultValues: { nombre: "", usuario: "", contrasena: "" },
  });

  async function enviar(datos: DatosUsuarioNuevo) {
    setError(null);
    try {
      const r = await crearEmpleado(datos);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      reset();
      mostrar(`Listo: ${datos.nombre} ya puede entrar con «${datos.usuario.trim().toLowerCase()}»`);
      router.refresh();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }

  return (
    <Card>
      <form method="post" onSubmit={handleSubmit(enviar)} noValidate className="flex flex-col gap-4">
        <h2 className="text-h2">Agregar un empleado</h2>
        {error && (
          <div role="alert">
            <AlertRow tono="peligro" titulo={error} />
          </div>
        )}
        <Campo etiqueta="Nombre" autoComplete="off" error={errors.nombre?.message} {...register("nombre")} />
        <Campo
          etiqueta="Usuario"
          ayuda="Con esto entra, sin mail. Por ejemplo: cesar"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          error={errors.usuario?.message}
          {...register("usuario")}
        />
        <Campo
          etiqueta="Contraseña"
          type="password"
          ayuda="6 letras o números como mínimo. Anotásela y dásela vos."
          autoComplete="new-password"
          error={errors.contrasena?.message}
          {...register("contrasena")}
        />
        <Button type="submit" tamanio="L" ancho icono={<UserPlus aria-hidden />} procesando={isSubmitting} disabled={!listo}>
          Crear usuario
        </Button>
      </form>
    </Card>
  );
}

function OpcionesEmpleado({ usuario, onCerrar }: { usuario: UsuarioFila; onCerrar: () => void }) {
  const router = useRouter();
  const { mostrar } = useToast();
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);

  async function guardarContrasena() {
    setError(null);
    setGuardando(true);
    try {
      const r = await cambiarContrasena({ id: usuario.id, contrasena });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      mostrar(`Contraseña nueva guardada para ${usuario.nombre}`);
      onCerrar();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  }

  async function alternarActivo() {
    setGuardando(true);
    try {
      const r = await cambiarActivo({ id: usuario.id, activo: !usuario.activo });
      if (!r.ok) {
        setError(r.error);
        setConfirmar(false);
        return;
      }
      mostrar(usuario.activo ? `${usuario.nombre} ya no puede entrar` : `${usuario.nombre} puede volver a entrar`);
      setConfirmar(false);
      onCerrar();
      router.refresh();
    } catch (e) {
      setError(mensajeDeError(e));
      setConfirmar(false);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <>
      <BottomSheet abierto onCerrar={onCerrar} titulo={usuario.nombre}>
        <div className="flex flex-col gap-4">
          {error && (
            <div role="alert">
              <AlertRow tono="peligro" titulo={error} />
            </div>
          )}
          {usuario.activo && (
            <>
              <Campo
                etiqueta="Contraseña nueva"
                type="password"
                autoComplete="new-password"
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
                ayuda="La vieja deja de andar. No se manda ningún mail."
              />
              <Button
                tamanio="L"
                ancho
                icono={<KeyRound aria-hidden />}
                procesando={guardando}
                disabled={contrasena.length < 6}
                onClick={guardarContrasena}
              >
                Guardar contraseña
              </Button>
            </>
          )}
          <Button variante="outline" tamanio="L" ancho onClick={() => setConfirmar(true)} disabled={guardando}>
            {usuario.activo ? "Desactivar usuario" : "Volver a activar"}
          </Button>
        </div>
      </BottomSheet>
      <ConfirmDialog
        abierto={confirmar}
        titulo={usuario.activo ? `¿Desactivás a ${usuario.nombre}?` : `¿Activás a ${usuario.nombre}?`}
        mensaje={
          usuario.activo
            ? "No va a poder entrar más, ni con la sesión abierta. Lo que cargó queda guardado."
            : "Va a poder entrar de nuevo con su usuario y contraseña."
        }
        textoConfirmar={usuario.activo ? "Desactivar" : "Activar"}
        procesando={guardando}
        onCancelar={() => setConfirmar(false)}
        onConfirmar={alternarActivo}
      />
    </>
  );
}
