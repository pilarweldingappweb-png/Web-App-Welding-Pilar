import { ListaPaginada } from "@/components/ui/Paginador";
import type { Metadata } from "next";
import { Cabecera } from "@/components/layout/Cabecera";
import { Suspense } from "react";
import { CircleAlert, Plus, ScanLine } from "lucide-react";
import { AlertRow } from "@/components/ui/AlertRow";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListRow } from "@/components/ui/ListRow";
import { SkeletonLista } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";
import { fechaCorta, hoyAr } from "@/lib/fechas";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { TITULO_TANDA, avanceTanda, faltantesTanda, type Tanda } from "@/lib/tandas";
import { leerTandas } from "@/lib/tandas-servidor";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { TEXTO_ESTADO_TANDA } from "@/lib/tandas";
import { BorrarTanda, TandaSalio } from "./BorrarTanda";

export const metadata: Metadata = { title: "Tandas" };

const dia = (f: string) => new Date(`${f}T12:00:00-03:00`);

function TarjetaTanda({ tanda, hoy }: { tanda: Tanda; hoy: string }) {
  const { dias, estimados, atrasada } = avanceTanda(tanda, hoy);
  const faltan = faltantesTanda(tanda);
  const volvieron = tanda.items.filter((i) => i.volvio).length;
  const armando = tanda.estado === "armando";
  return (
    <Card className="flex flex-col gap-3" aria-label={`${TITULO_TANDA[tanda.tipo]} del ${fechaCorta(dia(tanda.salida))}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-h2">
          {TITULO_TANDA[tanda.tipo]}
          {tanda.destino ? ` · ${tanda.destino}` : ""}
        </h2>
        <p className={cn("text-secundario", tanda.items.length === 0 ? "font-bold text-alerta-texto" : "text-tinta-media")}>
          {tanda.items.length === 0 ? "Sin tubos todavía" : tanda.items.length === 1 ? "1 tubo" : `${tanda.items.length} tubos`}
          {volvieron > 0 ? ` · volvieron ${volvieron}` : ""}
        </p>
      </div>
      <StatusBadge estado={armando ? "info" : "alerta"} className="self-start">
        {TEXTO_ESTADO_TANDA[tanda.estado]}
      </StatusBadge>
      {armando ? (
        <p className="text-cuerpo">
          Todavía no salió. Sumá los tubos y, cuando la lleves, tocá <strong>Salió la tanda</strong>.
        </p>
      ) : (
        <p className="text-cuerpo">
          Salió el {fechaCorta(dia(tanda.salida))} · hace {dias} {dias === 1 ? "día" : "días"}
          {tanda.vueltaEstimada ? ` · vuelve aprox. el ${fechaCorta(dia(tanda.vueltaEstimada))}` : ""}
        </p>
      )}
      {!armando && estimados !== null && (
        <div
          role="meter"
          aria-label="Días fuera contra lo estimado"
          aria-valuemin={0}
          aria-valuemax={estimados}
          aria-valuenow={Math.min(dias, estimados)}
          className="h-2.5 w-full overflow-hidden rounded-full bg-hover"
        >
          <div className={cn("h-full rounded-full", atrasada ? "bg-peligro" : "bg-ok")} style={{ width: `${Math.min(100, (dias / estimados) * 100)}%` }} />
        </div>
      )}
      {tanda.items.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Tubos de la tanda">
          {tanda.items.map((i) => (
            <li
              key={i.tuboId}
              className={cn(
                "codigo flex items-center gap-1.5 rounded-full border-[1.5px] px-3 py-1 text-secundario font-bold",
                i.volvio ? "border-ok bg-ok-bg text-ok" : "border-borde bg-tarjeta",
              )}
            >
              <span aria-hidden className={cn("h-4 w-2 rounded-sm", i.volvio ? "bg-ok" : "bg-tinta-suave")} />
              {i.codigo}
              {i.volvio && <span className="sr-only">(volvió)</span>}
            </li>
          ))}
        </ul>
      )}
      {!armando && faltan.length > 0 && (
        <AlertRow
          tono="peligro"
          icono={<CircleAlert />}
          titulo={faltan.length === 1 ? `Falta volver el ${faltan[0]!.codigo}` : `Faltan volver ${faltan.length}: ${faltan.map((f) => f.codigo).join(", ")}`}
        />
      )}
      {!armando && faltan.length === 0 && atrasada && <AlertRow tono="alerta" titulo="Ya tendría que haber vuelto." />}
      {armando ? (
        <div className="flex flex-wrap gap-3">
          {tanda.items.length > 0 && <TandaSalio id={tanda.id} hoy={hoy} />}
          <ButtonLink href={`/tandas/${tanda.id}/escanear?modo=ida`} variante="outline" tamanio="M" icono={<Plus aria-hidden />}>
            Sumar tubos
          </ButtonLink>
          {tanda.items.length === 0 && <BorrarTanda id={tanda.id} titulo={TITULO_TANDA[tanda.tipo]} />}
        </div>
      ) : (
        <>
          {/* "Llegó" solo cuando la tanda está afuera: es el momento de registrar la vuelta. */}
          <ButtonLink href={`/tandas/${tanda.id}/escanear?modo=vuelta`} variante="dark" tamanio="M" icono={<ScanLine aria-hidden />} className="self-start">
            {tanda.tipo === "prueba" ? "Llegó: fotografiar certificado y escanear" : "Llegó: escanear al recibir"}
          </ButtonLink>
          <p className="text-secundario text-tinta-media">Ya salió: no se le suman tubos. Los que mandes ahora van a una tanda nueva.</p>
        </>
      )}
    </Card>
  );
}

async function Contenido() {
  const supabase = await supabaseServidor();
  const [abiertas, cerradas] = await Promise.all([leerTandas(supabase, { abiertas: true }), leerTandas(supabase, { abiertas: false })]);
  const hoy = hoyAr();
  return (
    <>
      {abiertas.length === 0 ? (
        <EmptyState titulo="No hay tandas afuera" bajada="Cuando mandes tubos a recargar o a prueba, aparecen acá." accion={<ButtonLink href="/tubos?filtro=galpon_vacio" variante="outline" tamanio="M">Ver los vacíos</ButtonLink>} />
      ) : (
        abiertas.map((t) => <TarjetaTanda key={t.id} tanda={t} hoy={hoy} />)
      )}
      {cerradas.length > 0 && (
        <section className="flex flex-col gap-3" aria-labelledby="cerradas">
          <h2 id="cerradas" className="text-h2">Volvieron completas</h2>
          {/* De a 10 por página (19/12, sin scroll infinito). */}
          <ListaPaginada id="lista-tandas-cerradas" nombre="tandas" className="divide-y divide-divisor overflow-hidden rounded-tarjeta border border-divisor bg-tarjeta">
            {cerradas.map((t) => (
              <ListRow
                key={t.id}
                titulo={`${TITULO_TANDA[t.tipo]}${t.destino ? ` · ${t.destino}` : ""}`}
                bajada={`Salió el ${fechaCorta(dia(t.salida))} · ${t.items.length} ${t.items.length === 1 ? "tubo" : "tubos"}`}
              />
            ))}
          </ListaPaginada>
        </section>
      )}
    </>
  );
}

export default function PaginaTandas() {
  return (
    <>
      {/* En el celu estas pantallas no están en el menú de abajo: "Hoy" para volver (en la compu está la barra de arriba). */}
      {/* En la compu el botón va en el encabezado, como "Agregar parada" (19/12: medía 1200 px). */}
      <Cabecera
        titulo="Tandas"
        volver={{ href: "/", texto: "Hoy" }}
        accion={
          <ButtonLink href="/tandas/nueva" tamanio="L" ancho icono={<Plus aria-hidden />} className="compu:w-auto">
            Armar tanda nueva
          </ButtonLink>
        }
      />
      <Suspense fallback={<SkeletonLista filas={3} />}>
        <Contenido />
      </Suspense>
    </>
  );
}
