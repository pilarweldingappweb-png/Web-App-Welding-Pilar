"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, FileText, MessageCircle, ScanLine } from "lucide-react";
import { AlertRow } from "@/components/ui/AlertRow";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, ButtonLink, claseBoton } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { LinkText } from "@/components/ui/LinkText";
import { cn } from "@/lib/cn";
import { mensajeDeError } from "@/lib/errores";
import { fechaCorta, hora } from "@/lib/fechas";
import type { DatosRemito } from "@/lib/remito-pdf";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { normalizarTelefono } from "@/lib/telefono";
import { linkWhatsApp, numeroRemito, textoRemito } from "@/lib/whatsapp";

type Props = { remito: DatosRemito; firmaUrl: string | null; urlPublica: string };

function frase(remito: DatosRemito): React.ReactNode {
  const entregados = remito.items.filter((i) => i.accion === "entregado");
  const retirados = remito.items.filter((i) => i.accion === "retirado");
  const cliente = <strong>{remito.cliente.nombre}</strong>;
  // "Hermanos Fernández S.R.L." ya termina en punto: no repetirlo.
  const fin = remito.cliente.nombre.trim().endsWith(".") ? "" : ".";
  if (entregados.length === 1 && retirados.length === 0)
    return <>El <strong className="codigo">{entregados[0]?.codigo}</strong> quedó en {cliente}{fin}</>;
  if (entregados.length > 1 && retirados.length === 0) return <>Los {entregados.length} tubos quedaron en {cliente}{fin}</>;
  if (entregados.length === 0 && retirados.length === 1)
    return <>Retiraste el <strong className="codigo">{retirados[0]?.codigo}</strong> de {cliente}{fin}</>;
  if (entregados.length === 0) return <>Retiraste {retirados.length} tubos de {cliente}{fin}</>;
  return <>Dejaste {entregados.length} y retiraste {retirados.length} en {cliente}{fin}</>;
}

/** Listo (§9.9): fondo verde, check animado, remito y "Mandar remito por WhatsApp" (§8.8). */
export function Listo({ remito, firmaUrl, urlPublica }: Props) {
  const router = useRouter();
  const [telefono, setTelefono] = useState(remito.cliente.telefono_e164);
  const [cargarTel, setCargarTel] = useState(false);
  const [telTexto, setTelTexto] = useState("");
  const [errorTel, setErrorTel] = useState<string | null>(null);
  const [guardandoTel, setGuardandoTel] = useState(false);
  const fecha = new Date(remito.fecha);
  const texto = textoRemito({ cliente: remito.cliente.nombre, numero: remito.numero, url: urlPublica, negocio: remito.negocio.nombre });

  async function guardarTelefono() {
    setErrorTel(null);
    const e164 = normalizarTelefono(telTexto);
    if (!e164) {
      setErrorTel("Ese número no parece un teléfono. Escribilo con el código de área, por ejemplo 11 5303-8409.");
      return;
    }
    setGuardandoTel(true);
    try {
      const { error } = await supabaseNavegador().rpc("actualizar_telefono_cliente", { p_cliente: remito.cliente.id, p_telefono: e164 });
      if (error) throw error;
      setTelefono(e164);
      setCargarTel(false);
      window.open(linkWhatsApp(e164, texto), "_blank", "noopener");
    } catch (e) {
      setErrorTel(mensajeDeError(e));
    } finally {
      setGuardandoTel(false);
    }
  }

  return (
    <div className="superficie-oscura -mx-5 -mt-[max(0.75rem,env(safe-area-inset-top))] -mb-8 flex min-h-dvh flex-col gap-5 bg-ok px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-8 text-blanco compu:mx-0 compu:mt-0 compu:min-h-0 compu:rounded-tarjeta compu:p-8">
      <div className="flex items-center gap-4">
        <span className="flex size-16 items-center justify-center rounded-full bg-tarjeta text-ok">
          <Check aria-hidden className="size-9 animate-check" strokeWidth={3} />
        </span>
        <h1 className="text-display">Listo.</h1>
      </div>
      <p className="text-cuerpo-l">{frase(remito)}</p>

      <div className="flex flex-col gap-3 rounded-tarjeta bg-tarjeta p-4.5 text-tinta">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="codigo text-cuerpo-l font-extrabold">REMITO {numeroRemito(remito.numero)}</p>
          <p className="text-secundario text-tinta-media">
            {fechaCorta(fecha)} · {hora(fecha)}
          </p>
        </div>
        <ul className="flex flex-col divide-y divide-divisor border-y border-dashed border-borde">
          {remito.items.map((i) => (
            <li key={`${i.codigo}-${i.accion}`} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2">
              <span className="text-secundario text-tinta-media">{i.accion === "entregado" ? "Entregado" : "Se llevó vacío"}</span>
              <span className="min-w-0 text-right font-bold">
                <span className="codigo">{i.codigo}</span> · {i.gas}
                {i.capacidad ? ` ${i.capacidad}` : ""}
              </span>
            </li>
          ))}
          <li className="flex justify-between gap-3 py-2">
            <span className="text-secundario text-tinta-media">Ubicación</span>
            <span className="font-bold">{remito.lat != null ? "Guardada en el mapa" : "Sin ubicación"}</span>
          </li>
        </ul>
        <div className="flex flex-col gap-1.5">
          <p className="text-secundario text-tinta-media">Firma de quien recibe</p>
          <div className="flex h-24 items-center justify-center rounded-boton-m bg-hover">
            {firmaUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- link firmado de Storage, corto y privado
              <img src={firmaUrl} alt={`Firma de ${remito.firmante ?? "quien recibe"}`} className="max-h-22 max-w-full object-contain" />
            ) : (
              <span className="text-secundario text-tinta-suave">Sin firma</span>
            )}
          </div>
          {remito.firmante && <p className="text-cuerpo">{remito.firmante}</p>}
        </div>
      </div>

      <div className="mt-auto flex flex-col gap-3">
        {telefono ? (
          <a
            href={linkWhatsApp(telefono, texto)}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(claseBoton({ variante: "light", tamanio: "L", ancho: true }), "min-h-16")}
          >
            <MessageCircle aria-hidden />
            <span>Mandar remito por WhatsApp</span>
          </a>
        ) : (
          <Button variante="light" tamanio="L" ancho className="min-h-16" icono={<MessageCircle aria-hidden />} onClick={() => setCargarTel(true)}>
            Mandar remito por WhatsApp
          </Button>
        )}
        <a
          href={`/api/remitos/${remito.id}/pdf`}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(claseBoton({ variante: "outline", tamanio: "L", ancho: true }), "text-blanco")}
        >
          <FileText aria-hidden />
          <span>Ver PDF</span>
        </a>
        <ButtonLink href={`/escanear?cliente=${remito.cliente.id}`} variante="outline" tamanio="L" ancho icono={<ScanLine aria-hidden />} className="text-blanco">
          ¿Dejás otro acá? Escanealo
        </ButtonLink>
        <LinkText href="/" tono="claro" className="self-center" onClick={() => router.refresh()}>
          Terminé, volver al inicio
        </LinkText>
      </div>

      <BottomSheet abierto={cargarTel} onCerrar={() => setCargarTel(false)} titulo={`Cargá el teléfono de ${remito.cliente.nombre}`} sinGuardar={telTexto.trim().length > 0}>
        <div className="flex flex-col gap-4 text-tinta">
          <p className="text-cuerpo text-tinta-media">Falta el teléfono. Cargalo y te abrimos WhatsApp con el remito.</p>
          {errorTel && (
            <div role="alert">
              <AlertRow tono="peligro" titulo={errorTel} />
            </div>
          )}
          <Campo etiqueta="Teléfono" type="tel" inputMode="tel" placeholder="11 5303-8409" value={telTexto} onChange={(e) => setTelTexto(e.target.value)} />
          <Button tamanio="L" ancho procesando={guardandoTel} onClick={guardarTelefono}>
            Guardar y abrir WhatsApp
          </Button>
        </div>
      </BottomSheet>
    </div>
  );
}
