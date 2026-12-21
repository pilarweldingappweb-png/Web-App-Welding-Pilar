import type { Metadata } from "next";
import { Cabecera } from "@/components/layout/Cabecera";
import { Suspense } from "react";
import { Bell, Building2, CalendarClock, Flame, Tag, Users } from "lucide-react";
import { ListGroup, ListRow } from "@/components/ui/ListRow";
import { SkeletonLista } from "@/components/ui/Skeleton";
import { formatearDinero } from "@/lib/dinero";
import { hoyAr } from "@/lib/fechas";
import { telefonoParaMostrar } from "@/lib/telefono";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { datosConfig } from "./datos";
import { ErroresApp } from "./ErroresApp";
import { SonidoEscaner } from "./SonidoEscaner";

export const metadata: Metadata = { title: "Configuración" };

/** "Errores de la app" es para soporte (rediseño 18/12): solo con `?soporte=1`. */
async function Errores() {
  const supabase = await supabaseServidor();
  const { data: errores } = await supabase.from("errores_app").select("id, created_at, ruta, mensaje, stack").order("created_at", { ascending: false }).limit(20);
  return <ErroresApp errores={errores ?? []} />;
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/configuracion">["searchParams"] }) {
  const [{ cfg, precios, gases }, sp] = await Promise.all([datosConfig(), searchParams]);
  const soporte = sp.soporte === "1";
  const hoy = hoyAr();
  const vigente = (c: "alquiler_mes" | "acarreo") => precios.find((p) => p.concepto === c && p.desde <= hoy)?.precio;
  const alquiler = vigente("alquiler_mes");
  const acarreo = vigente("acarreo");
  const activos = gases.filter((g) => g.activo).length;
  return (
    <>
      {/* También en la compu: es el resumen con lo cargado en cada sección (auditoría UX 20/12). */}
      <ListGroup>
        <ListRow
          href="/configuracion/negocio"
          icono={<Building2 />}
          iconoTono={cfg.telefono ? "info" : "alerta"}
          titulo="Tu negocio"
          // Sin teléfono, el remito y los mensajes salen sin él: se avisa hasta que se cargue (QA 14/12).
          bajada={cfg.telefono ? `${cfg.nombre} · ${telefonoParaMostrar(cfg.telefono)}` : "Falta el teléfono (WhatsApp): sale en los remitos y los mensajes"}
        />
        <ListRow
          href="/configuracion/precios"
          icono={<Tag />}
          iconoTono="info"
          titulo="Precios"
          bajada={[alquiler !== undefined ? `Alquiler ${formatearDinero(alquiler)}` : null, acarreo !== undefined ? `Acarreo ${formatearDinero(acarreo)}` : null].filter(Boolean).join(" · ") || "Sin precios cargados"}
        />
        <ListRow
          href="/configuracion/alquiler"
          icono={<CalendarClock />}
          iconoTono="info"
          titulo="Alquiler"
          bajada={`Un mes cada ${cfg.periodo_alquiler_dias} días${cfg.periodos_sin_cargo ? ` · ${cfg.periodos_sin_cargo} ${cfg.periodos_sin_cargo === 1 ? "mes" : "meses"} sin cobrar` : ""}`}
        />
        <ListRow href="/configuracion/gases" icono={<Flame />} iconoTono="info" titulo="Tipos de gas" bajada={`${activos} en uso`} />
        <ListRow href="/configuracion/avisos" icono={<Bell />} iconoTono="info" titulo="Avisos" bajada="Cuándo te avisa la app" />
        <ListRow href="/configuracion/usuarios" icono={<Users />} iconoTono="info" titulo="Usuarios" bajada="Crear al empleado, cambiarle la contraseña o desactivarlo" />
      </ListGroup>
      <SonidoEscaner />
      {soporte && <Errores />}
    </>
  );
}

/** Configuración del dueño (§9.19): una lista de secciones; cada una abre su pantalla (QA 14/12). */
export default function PaginaConfiguracion({ searchParams }: PageProps<"/configuracion">) {
  return (
    <>
      {/* En el celu estas pantallas no están en el menú de abajo: "Hoy" para volver (en la compu está la barra de arriba). */}
      <Cabecera titulo="Configuración" volver={{ href: "/", texto: "Hoy" }} compuOculto />
      <div className="flex flex-col gap-4">
        <Suspense fallback={<SkeletonLista filas={6} />}>
          <Contenido searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
