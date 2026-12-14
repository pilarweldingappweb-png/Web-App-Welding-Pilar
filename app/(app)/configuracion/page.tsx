import type { Metadata } from "next";
import { BackLink } from "@/components/ui/LinkText";
import { Suspense } from "react";
import { Users } from "lucide-react";
import { ListGroup, ListRow } from "@/components/ui/ListRow";
import { SkeletonLista } from "@/components/ui/Skeleton";
import { hoyAr } from "@/lib/fechas";
import { telefonoParaMostrar } from "@/lib/telefono";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { ErroresApp } from "./ErroresApp";
import { SeccionAlquiler, SeccionAvisos, SeccionGases, SeccionNegocio, SeccionPrecios } from "./Secciones";

export const metadata: Metadata = { title: "Configuración" };

async function Contenido() {
  const supabase = await supabaseServidor();
  const [{ data: cfg, error }, { data: tarifas }, { data: gases }, { data: errores }] = await Promise.all([
    supabase.from("negocio_config").select("*").eq("id", 1).single(),
    supabase.from("tarifas").select("id, concepto, precio, vigente_desde").is("gas_id", null).is("capacidad", null).order("vigente_desde", { ascending: false }),
    supabase.from("tipos_gas").select("id, nombre, activo").order("nombre"),
    supabase.from("errores_app").select("id, created_at, ruta, mensaje, stack").order("created_at", { ascending: false }).limit(20),
  ]);
  if (error) throw error;
  const logoUrl = cfg.logo_path ? supabase.storage.from("logos").getPublicUrl(cfg.logo_path).data.publicUrl : null;
  const precios = (tarifas ?? []).map((t) => ({ id: t.id, concepto: t.concepto as "alquiler_mes" | "acarreo", precio: Number(t.precio), desde: t.vigente_desde }));
  return (
    <>
      <SeccionNegocio nombre={cfg.nombre} telefono={cfg.telefono ? telefonoParaMostrar(cfg.telefono) : ""} logoUrl={logoUrl} />
      <SeccionPrecios precios={precios} hoy={hoyAr()} />
      <SeccionAlquiler periodo={cfg.periodo_alquiler_dias} sinCargo={cfg.periodos_sin_cargo} />
      <SeccionGases gases={gases ?? []} />
      <SeccionAvisos avisoPh={cfg.aviso_ph_dias} entregaPh={cfg.dias_ph_entrega} parado={cfg.umbral_parado_dias} sinMovimiento={cfg.umbral_sin_movimiento_dias} bloquearPh={cfg.bloquear_entrega_ph_vencida} />
      <ErroresApp errores={errores ?? []} />
    </>
  );
}

/** Configuración del dueño (§9.19). */
export default function PaginaConfiguracion() {
  return (
    <>
      {/* En el celu estas pantallas no están en el menú de abajo: "Hoy" para volver (en la compu está la barra de arriba). */}
      <BackLink href="/" texto="Hoy" className="compu:hidden" />
      <h1 className="text-display compu:text-h1-compu">Configuración</h1>
      <ListGroup>
        <ListRow
          href="/configuracion/usuarios"
          icono={<Users />}
          iconoTono="info"
          titulo="Usuarios"
          bajada="Crear al empleado, cambiarle la contraseña o desactivarlo"
        />
      </ListGroup>
      <Suspense fallback={<SkeletonLista filas={5} />}>
        <div className="grid gap-4 compu:grid-cols-2 compu:items-start">
          <Contenido />
        </div>
      </Suspense>
    </>
  );
}
