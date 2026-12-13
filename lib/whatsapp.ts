import { numeroWhatsApp } from "./telefono";

/** WhatsApp manual (§8.8): se abre el chat con el texto armado; él solo toca Enviar. */
export function linkWhatsApp(telefonoE164: string, texto: string): string {
  return `https://wa.me/${numeroWhatsApp(telefonoE164)}?text=${encodeURIComponent(texto)}`;
}

export function numeroRemito(numero: number): string {
  return String(numero).padStart(6, "0");
}

export function textoRemito(p: { cliente: string; numero: number; url: string; negocio: string }): string {
  return `Hola ${p.cliente}, te dejo el remito N° ${numeroRemito(p.numero)} de hoy: ${p.url}. ¡Gracias! — ${p.negocio}`;
}

export function textoRecordatorio(p: {
  cliente: string;
  factura: string;
  fecha: string;
  importe: string;
  vencimiento: string;
}): string {
  return `Hola ${p.cliente}, ¿cómo va? Te recuerdo que tenés pendiente la factura ${p.factura} del ${p.fecha} por ${p.importe}, vencida el ${p.vencimiento}. Cualquier cosa avisame. ¡Gracias!`;
}

/** Botón WhatsApp de la ficha del cliente: un saludo y los tubos que tiene, para no abrir el chat vacío. */
export function textoSaludoCliente(p: { cliente: string; negocio: string | null; tubos: string[] }): string {
  const saludo = `Hola ${p.cliente}, ¿cómo va?${p.negocio ? ` Te escribo de ${p.negocio}.` : ""}`;
  if (p.tubos.length === 0) return saludo;
  const lista = p.tubos.length <= 6 ? `: ${p.tubos.join(", ")}` : "";
  return `${saludo} Tenés ${p.tubos.length === 1 ? "1 tubo nuestro" : `${p.tubos.length} tubos nuestros`}${lista}.`;
}

export function textoTuboParado(p: { cliente: string; codigo: string; dias: number; pagaAlquiler: boolean }): string {
  const alquiler = p.pagaAlquiler ? " Cada 30 días se cobra un mes de alquiler." : "";
  return `Hola ${p.cliente}, el tubo ${p.codigo} lleva ${p.dias} días con ustedes.${alquiler} ¿Lo pasamos a buscar o lo cambiamos por uno lleno?`;
}
