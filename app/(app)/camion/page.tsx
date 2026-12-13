import type { Metadata } from "next";
import { BackLink } from "@/components/ui/LinkText";
import { Suspense } from "react";
import { PackageCheck, Truck, Undo2, Upload } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListGroup, ListRow } from "@/components/ui/ListRow";
import { Skeleton, SkeletonLista } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { esquemaCamion, textoHecho } from "@/lib/camion";
import { hora } from "@/lib/fechas";
import { supabaseServidor } from "@/lib/supabase/servidor";

export const metadata: Metadata = { title: "Tu camión" };

async function Contenido() {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase.rpc("estado_camion");
  if (error) throw error;
  const camion = esquemaCamion.parse(data);
  const llenos = camion.arriba.filter((t) => t.lleno);
  const vacios = camion.arriba.filter((t) => !t.lleno);

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <StatTile oscuro orden="arriba" cifra={llenos.length} etiqueta="Llenos arriba" detalle={camion.salio_con ? `Saliste con ${camion.salio_con}` : undefined} />
        <StatTile orden="arriba" cifra={vacios.length} etiqueta="Vacíos levantados" />
      </div>

      <ButtonLink href="/camion/cargar" tamanio="L" ancho icono={<Upload aria-hidden />}>
        Cargar tubos al camión
      </ButtonLink>

      {camion.arriba.length > 0 && (
        <section className="flex flex-col gap-3" aria-labelledby="arriba">
          <h2 id="arriba" className="text-h2">Arriba del camión</h2>
          <ListGroup>
            {camion.arriba.map((t) => (
              <ListRow
                key={t.tubo_id}
                icono={t.lleno ? <Truck /> : <Undo2 />}
                iconoTono={t.lleno ? "info" : "retiro"}
                titulo={<span className="codigo">{t.codigo}</span>}
                bajada={`${t.gas}${t.capacidad ? ` · ${t.capacidad}` : ""} · ${t.lleno ? "lleno" : `vacío${t.cliente ? `, de ${t.cliente}` : ""}`}`}
              />
            ))}
          </ListGroup>
        </section>
      )}

      <section className="flex flex-col gap-3" aria-labelledby="hoy">
        <h2 id="hoy" className="text-h2">Lo que hiciste hoy</h2>
        {camion.hoy.length === 0 ? (
          <EmptyState icono={<Truck />} titulo="Todavía no hiciste nada hoy" bajada="Cargá los llenos al camión para arrancar." />
        ) : (
          <ListGroup>
            {camion.hoy.map((m) => (
              <ListRow
                key={m.id}
                titulo={<><span className="codigo">{m.codigo}</span> · {m.gas}</>}
                bajada={textoHecho(m.tipo, m.cliente)}
                extra={<span className="text-secundario text-tinta-media">{hora(new Date(m.ocurrido_en))}</span>}
              />
            ))}
          </ListGroup>
        )}
      </section>

      {camion.arriba.length > 0 || camion.jornada ? (
        <div className="superficie-oscura flex flex-col gap-3 rounded-tarjeta bg-ok p-4.5 text-blanco">
          <h2 className="text-h2">Al volver al galpón</h2>
          <p className="text-cuerpo">Escaneá lo que bajás y te decimos si falta algo.</p>
          <ButtonLink href="/camion/cerrar" variante="light" tamanio="L" ancho icono={<PackageCheck aria-hidden />}>
            Cerrar el día
          </ButtonLink>
        </div>
      ) : (
        <Card>
          <p className="text-cuerpo text-tinta-media">El camión está vacío y no hay un día abierto.</p>
        </Card>
      )}
    </>
  );
}

export default function PaginaCamion() {
  return (
    <>
      {/* En el celu estas pantallas no están en el menú de abajo: "Hoy" para volver (en la compu está la barra de arriba). */}
      <BackLink href="/" texto="Hoy" className="compu:hidden" />
      <h1 className="text-display compu:text-h1-compu">Tu camión</h1>
      <Suspense
        fallback={
          <div className="flex flex-col gap-4" aria-busy>
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
            <SkeletonLista filas={4} />
          </div>
        }
      >
        <Contenido />
      </Suspense>
    </>
  );
}
