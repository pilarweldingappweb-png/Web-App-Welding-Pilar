import type { Metadata } from "next";
import { Cabecera } from "@/components/layout/Cabecera";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/ui/LinkText";
import { SkeletonLista } from "@/components/ui/Skeleton";
import { hoyAr } from "@/lib/fechas";
import { telefonoParaMostrar } from "@/lib/telefono";
import { datosConfig, esSeccion, SECCIONES, type ClaveSeccion } from "../datos";
import { SeccionAlquiler, SeccionAvisos, SeccionGases, SeccionNegocio, SeccionPrecios } from "../Secciones";

export async function generateMetadata({ params }: PageProps<"/configuracion/[seccion]">): Promise<Metadata> {
  const { seccion } = await params;
  return { title: esSeccion(seccion) ? SECCIONES[seccion] : "Configuración" };
}

async function Contenido({ seccion }: { seccion: ClaveSeccion }) {
  const { cfg, precios, gases, logoUrl } = await datosConfig();
  switch (seccion) {
    case "negocio":
      return (
        <SeccionNegocio
          nombre={cfg.nombre}
          telefono={cfg.telefono ? telefonoParaMostrar(cfg.telefono) : ""}
          direccion={cfg.direccion ?? ""}
          cuit={cfg.cuit ?? ""}
          logoUrl={logoUrl}
        />
      );
    case "precios":
      return <SeccionPrecios precios={precios} hoy={hoyAr()} />;
    case "alquiler":
      return <SeccionAlquiler periodo={cfg.periodo_alquiler_dias} sinCargo={cfg.periodos_sin_cargo} />;
    case "gases":
      return <SeccionGases gases={gases} />;
    case "avisos":
      return (
        <SeccionAvisos
          avisoPh={cfg.aviso_ph_dias}
          entregaPh={cfg.dias_ph_entrega}
          parado={cfg.umbral_parado_dias}
          sinMovimiento={cfg.umbral_sin_movimiento_dias}
          venceFactura={cfg.dias_vencimiento_factura}
          bloquearPh={cfg.bloquear_entrega_ph_vencida}
        />
      );
  }
}

async function Seccion({ params }: { params: PageProps<"/configuracion/[seccion]">["params"] }) {
  const { seccion } = await params;
  if (!esSeccion(seccion)) notFound();
  return (
    <>
      <Cabecera titulo={SECCIONES[seccion]} />
      <div>
        <Contenido seccion={seccion} />
      </div>
    </>
  );
}

/** Una sección de Configuración, con un solo "Guardar" (QA 14/12). */
export default function PaginaSeccion({ params }: PageProps<"/configuracion/[seccion]">) {
  return (
    <>
      <BackLink href="/configuracion" texto="Configuración" className="compu:hidden" />
      <Suspense fallback={<SkeletonLista filas={3} />}>
        <Seccion params={params} />
      </Suspense>
    </>
  );
}
