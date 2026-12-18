import { EmptyState } from "@/components/ui/EmptyState";
import { Money } from "@/components/ui/Texto";
import { TEXTO_MEDIO } from "@/lib/esquemas-cuenta";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { AccionesPagoPendiente } from "./AccionesPagoPendiente";
import { nombreParaMostrar } from "@/lib/nombre-cliente";
import { ButtonLink } from "@/components/ui/Button";

const dia = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

/** Pagos a confirmar (§9.18): foto, quién lo cargó, confirmar o rechazar con motivo. */
export async function PagosAConfirmar() {
  const supabase = await supabaseServidor();
  const [{ data: pagos, error }, { data: perfiles }] = await Promise.all([
    supabase.from("pagos").select("*, clientes(nombre)").eq("estado", "a_confirmar").order("created_at"),
    supabase.from("profiles").select("id, nombre"),
  ]);
  if (error) throw error;
  const nombres = new Map((perfiles ?? []).map((p) => [p.id, p.nombre]));
  const urls = new Map<string, string>();
  await Promise.all(
    (pagos ?? [])
      .filter((p) => p.comprobante_path)
      .map(async (p) => {
        const { data } = await supabase.storage.from("comprobantes").createSignedUrl(p.comprobante_path!, 600);
        if (data) urls.set(p.id, data.signedUrl);
      }),
  );
  if (!pagos?.length) return <EmptyState titulo="No hay pagos para confirmar" bajada="Cuando el empleado cargue uno, aparece acá." accion={<ButtonLink href="/cobros?ver=deben" variante="outline" tamanio="M">Ver lo que te deben</ButtonLink>} />;
  return (
    <ul className="flex flex-col gap-3" aria-label="Pagos a confirmar">
      {pagos.map((p) => (
        <li key={p.id} className="flex flex-col gap-2.5 rounded-tarjeta border border-divisor bg-tarjeta p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-cuerpo-l font-bold">{nombreParaMostrar(p.clientes?.nombre ?? "")}</span>
            <Money monto={Number(p.importe)} className="text-h2" />
          </div>
          <p className="text-secundario text-tinta-media">
            {TEXTO_MEDIO[p.medio]} · {dia(p.fecha)}
            {p.medio === "cheque" && p.cheque_fecha_cobro ? ` · se cobra el ${dia(p.cheque_fecha_cobro)}` : ""} · lo cargó {p.created_by ? (nombres.get(p.created_by) ?? "el empleado") : "el empleado"}
          </p>
          {p.notas && <p className="text-cuerpo">Nota: {p.notas}</p>}
          {urls.get(p.id) && (
            <a href={urls.get(p.id)} target="_blank" rel="noopener noreferrer" className="self-start">
              {/* eslint-disable-next-line @next/next/no-img-element -- link firmado de Storage */}
              <img src={urls.get(p.id)} alt={`Comprobante del pago de ${p.clientes?.nombre ?? "el cliente"}`} className="max-h-48 rounded-boton-s border border-borde object-contain" />
            </a>
          )}
          <AccionesPagoPendiente pagoId={p.id} />
        </li>
      ))}
    </ul>
  );
}
