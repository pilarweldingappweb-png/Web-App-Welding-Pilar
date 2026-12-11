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

export function textoTuboParado(p: { cliente: string; codigo: string; dias: number; pagaAlquiler: boolean }): string {
  const alquiler = p.pagaAlquiler ? " Cada 30 días se cobra un mes de alquiler." : "";
  return `Hola ${p.cliente}, el tubo ${p.codigo} lleva ${p.dias} días con ustedes.${alquiler} ¿Lo pasamos a buscar o lo cambiamos por uno lleno?`;
}
