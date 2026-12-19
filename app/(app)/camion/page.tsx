import type { Metadata } from "next";
import { Cabecera } from "@/components/layout/Cabecera";
import { Suspense } from "react";
import { PackageCheck, Truck, Undo2, Upload } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListGroup, ListRow } from "@/components/ui/ListRow";
import { Skeleton, SkeletonLista } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { esquemaCamion, textoHecho } from "@/lib/camion";
import { AlertRow } from "@/components/ui/AlertRow";
import { hora, hoyAr } from "@/lib/fechas";
import { supabaseServidor } from "@/lib/supabase/servidor";

export const metadata: Metadata = { title: "Tu camión" };

async function Contenido() {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase.rpc("estado_camion");
  if (error) throw error;
  const camion = esquemaCamion.parse(data);
  const llenos = camion.arriba.filter((t) => t.lleno);
  const vacios = camion.arriba.filter((t) => !t.lleno);
  // Tubos que subieron otro día y siguen arriba: el día anterior no se cerró (QA 13/12).
  const hoy = hoyAr();
  const deAntes = camion.arriba.filter((t) => hoyAr(new Date(t.subio_en)) < hoy);
  const diaAbiertoViejo = camion.jornada != null && camion.jornada.fecha < hoy;

  // Compu: dos columnas (19/12: el botón y los recuadros medían 1200 px). En el celu, el mismo orden de siempre
  // (los bloques de cada columna se ordenan con `order`).
  return (
    <div className="flex flex-col gap-4 compu:grid compu:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] compu:items-start compu:gap-6">
      <div className="contents compu:flex compu:flex-col compu:gap-6">
      <div className="order-1 grid grid-cols-2 gap-3">
        <StatTile oscuro orden="arriba" cifra={llenos.length} etiqueta="Llenos arriba" detalle={camion.salio_con ? `Saliste con ${camion.salio_con}` : undefined} />
        <StatTile orden="arriba" cifra={vacios.length} etiqueta="Vacíos levantados" />
      </div>

      {(deAntes.length > 0 || diaAbiertoViejo) && (
        <AlertRow
          className="order-2"
          tono="alerta"
          titulo={
            deAntes.length === 0
              ? "Quedó abierto un día anterior del camión."
              : deAntes.length === 1
                ? "Quedó 1 tubo de otro día arriba del camión."
                : `Quedaron ${deAntes.length} tubos de otro día arriba del camión.`
          }
          bajada="¿Cerrás el día? Escaneá lo que bajás y anotamos lo que falte."
          href="/camion/cerrar"
        />
      )}

      <ButtonLink href="/camion/cargar" tamanio="L" ancho icono={<Upload aria-hidden />} className="order-3">
        Cargar tubos al camión
      </ButtonLink>

      <section className="order-5 flex flex-col gap-3" aria-labelledby="hoy">
        <h2 id="hoy" className="text-h2">Lo que hiciste hoy</h2>
        {camion.hoy.length === 0 ? (
          <EmptyState
            icono={<Truck />}
            titulo="Todavía no hiciste nada hoy"
            bajada={camion.arriba.length > 0 ? "Lo de arriba del camión está en la lista de arriba." : "Cargá los llenos al camión para arrancar."}
          />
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
      </div>

      <div className="contents compu:flex compu:flex-col compu:gap-6">
      {camion.arriba.length > 0 && (
        <section className="order-4 flex flex-col gap-3" aria-labelledby="arriba">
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

      {camion.arriba.length > 0 || camion.jornada ? (
        // Tarjeta clara (QA 14/12): con el verde eran cuatro colores fuertes en la misma pantalla.
        <Card className="order-6 flex flex-col gap-3">
          <h2 className="text-h2">Al volver al galpón</h2>
          <p className="text-cuerpo text-tinta-media">Escaneá lo que bajás y te decimos si falta algo.</p>
          <ButtonLink href="/camion/cerrar" variante="dark" tamanio="L" ancho icono={<PackageCheck aria-hidden />}>
            Cerrar el día
          </ButtonLink>
        </Card>
      ) : (
        <Card className="order-6">
          <p className="text-cuerpo text-tinta-media">El camión está vacío y no hay un día abierto.</p>
        </Card>
      )}
      </div>
    </div>
  );
}

export default function PaginaCamion() {
  return (
    <>
      {/* En el celu estas pantallas no están en el menú de abajo: "Hoy" para volver (en la compu está la barra de arriba). */}
      <Cabecera titulo="Tu camión" volver={{ href: "/", texto: "Hoy" }} />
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
