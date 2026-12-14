"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { EscaneoSerie, type RespuestaSerie } from "@/components/features/escaneo/EscaneoSerie";
import { useAlMostrar } from "@/components/features/escaneo/useAlMostrar";
import { registrarPorCodigo } from "@/components/features/movimientos/registrarPorCodigo";
import { AlertRow } from "@/components/ui/AlertRow";
import { BackLink } from "@/components/ui/LinkText";
import { Button } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { FileUpload } from "@/components/ui/FileUpload";
import { mensajeDeError } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { TITULO_TANDA, type Tanda } from "@/lib/tandas";

type Props = { tanda: Tanda; modo: "ida" | "vuelta"; hoy: string };

/**
 * Ida: cada tubo escaneado sale en la tanda (4.6). Vuelta: cada uno vuelve (4.7, 4.8);
 * en la prueba hidráulica primero se carga la fecha nueva y la foto del certificado (4.9).
 */
export function EscanearTanda({ tanda, modo, hoy }: Props) {
  const router = useRouter();
  const inicial = () => (modo === "vuelta" ? tanda.items.filter((i) => i.volvio).map((i) => i.tuboId) : tanda.items.map((i) => i.tuboId));
  const [hechos, setHechos] = useState<string[]>(inicial);
  const [datosPrueba, setDatosPrueba] = useState<{ fecha: string; certificado: string | null } | null>(null);
  useAlMostrar(() => {
    setHechos(inicial());
    setDatosPrueba(null);
  }, [tanda, modo]);

  const tipoMov = modo === "ida" ? (tanda.tipo === "recarga" ? "envio_recarga" : "envio_prueba") : tanda.tipo === "recarga" ? "vuelta_recarga" : "vuelta_prueba";

  const onCodigo = useCallback(
    async (codigo: string): Promise<RespuestaSerie> => {
      const r = await registrarPorCodigo(codigo, tipoMov, {
        tanda: tanda.id,
        phNueva: datosPrueba?.fecha,
        certificado: datosPrueba?.certificado,
        filtro: modo === "vuelta" ? (t) => (tanda.items.some((i) => i.tuboId === t.id) ? null : "Este tubo no salió en esta tanda.") : undefined,
      });
      if (!r.ok) {
        if (r.tubo && hechos.includes(r.tubo.id)) return { tono: "ok", titulo: `${r.tubo.codigo} ya estaba` };
        return { tono: r.codigo === "sin_conexion" ? "peligro" : "alerta", titulo: r.tubo ? r.tubo.codigo : codigo, bajada: r.mensaje };
      }
      setHechos((h) => (h.includes(r.tubo.id) ? h : [...h, r.tubo.id]));
      return {
        tono: "ok",
        titulo: modo === "ida" ? `${r.tubo.codigo} en la tanda` : `${r.tubo.codigo} volvió`,
        bajada: modo === "vuelta" ? (r.estado === "galpon_lleno" ? "Lleno en el galpón" : "Vacío en el galpón") : r.tubo.gas,
      };
    },
    [tipoMov, tanda, datosPrueba, modo, hechos],
  );

  const salir = async () => {
    // Una tanda que se armó y de la que no salió ningún tubo no queda colgada con 0 tubos (QA 13/12).
    if (modo === "ida" && hechos.length === 0) {
      await supabaseNavegador().rpc("borrar_tanda_vacia", { p_id: tanda.id });
    }
    router.push("/tandas");
    router.refresh();
  };

  if (modo === "vuelta" && tanda.tipo === "prueba" && !datosPrueba) {
    return <PasoCertificado tandaId={tanda.id} hoy={hoy} onListo={setDatosPrueba} />;
  }

  const total = tanda.items.length;
  const pendientes = modo === "vuelta" ? tanda.items.filter((i) => !hechos.includes(i.tuboId)) : [];
  return (
    <EscaneoSerie
      titulo={modo === "ida" ? `${TITULO_TANDA[tanda.tipo]}: escaneá cada tubo que sale` : "Escaneá cada tubo que volvió"}
      avance={modo === "ida" ? `${hechos.length} en la tanda` : `Volvieron ${hechos.length} de ${total}`}
      onCodigo={onCodigo}
      textoTerminar="Listo, terminé"
      onTerminar={() => void salir()}
      onCerrar={() => void salir()}
    >
      {pendientes.length > 0 && hechos.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-secundario font-bold text-tinta-media">Falta volver</p>
          <ul className="flex flex-wrap gap-2">
            {pendientes.map((t) => (
              <li key={t.tuboId} className="codigo rounded-full bg-hover px-3 py-1 text-secundario font-bold">
                {t.codigo}
              </li>
            ))}
          </ul>
        </div>
      )}
    </EscaneoSerie>
  );
}

function PasoCertificado({ tandaId, hoy, onListo }: { tandaId: string; hoy: string; onListo: (d: { fecha: string; certificado: string | null }) => void }) {
  const [fecha, setFecha] = useState(hoy);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState(false);

  async function seguir() {
    setError(null);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha > hoy) {
      setError("Poné la fecha de la prueba nueva (hoy o antes).");
      return;
    }
    setSubiendo(true);
    try {
      let ruta: string | null = null;
      if (archivo) {
        const extension = archivo.type === "application/pdf" ? "pdf" : archivo.type === "image/png" ? "png" : "jpg";
        ruta = `${tandaId}/${Date.now()}.${extension}`;
        const { error: e } = await supabaseNavegador().storage.from("certificados").upload(ruta, archivo, { contentType: archivo.type });
        if (e) throw e;
      }
      onListo({ fecha, certificado: ruta });
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setSubiendo(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <BackLink href="/tandas" texto="Tandas" />
      <h1 className="text-display compu:text-h1-compu">Volvió de la prueba hidráulica</h1>
      <p className="text-cuerpo text-tinta-media">Cargá la fecha de la prueba y sacale una foto al certificado. Después escaneás cada tubo.</p>
      {error && (
        <div role="alert">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}
      <Campo etiqueta="Fecha de la prueba nueva" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} ayuda="Vence 5 años después." />
      <FileUpload etiqueta="Fotografiar certificado" modo="factura" onArchivo={setArchivo} />
      <Button tamanio="L" ancho procesando={subiendo} onClick={seguir}>
        {archivo ? "Guardar y escanear los tubos" : "Seguir sin foto"}
      </Button>
    </div>
  );
}
