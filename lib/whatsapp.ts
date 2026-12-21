import { formatearDinero } from "./dinero";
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

export type FacturaPendiente = {
  numero: string;
  /** AAAA-MM-DD */
  fecha: string;
  /** Lo que falta pagar de esa factura. */
  saldo: number;
  /** AAAA-MM-DD; sin vencimiento se toma la fecha. */
  vencimiento: string | null;
};

/** "0001-00000001" → "N° 0001-00000001"; un saldo cargado a mano ("SALDO ANTERIOR") va tal cual, sin "N°". */
const nombreFactura = (numero: string) => {
  if (/\d/.test(numero)) return `N° ${numero}`;
  const t = numero.trim().toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

const ddmmaaaa = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

/**
 * Recordatorio de pago (Rubén, 21/12): todas las facturas pendientes del cliente, con el total.
 * "vencida el" solo si ya venció; si no, "vence el" (antes decía "vencida" con fechas que no habían llegado).
 */
export function textoRecordatorio(p: { cliente: string; facturas: FacturaPendiente[]; hoy: string }): string {
  const fs = [...p.facturas].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.numero.localeCompare(b.numero));
  const vence = (f: FacturaPendiente) => {
    const v = f.vencimiento ?? f.fecha;
    return v < p.hoy ? `vencida el ${ddmmaaaa(v)}` : v === p.hoy ? "vence hoy" : `vence el ${ddmmaaaa(v)}`;
  };
  const cierre = "Cualquier cosa avisame. ¡Gracias!";
  if (fs.length === 1) {
    const f = fs[0]!;
    return `Hola ${p.cliente}, ¿cómo va? Te recuerdo que tenés pendiente ${/\d/.test(f.numero) ? `la factura ${nombreFactura(f.numero)}` : nombreFactura(f.numero).toLowerCase()} del ${ddmmaaaa(f.fecha)} por ${formatearDinero(f.saldo)}, ${vence(f)}. ${cierre}`;
  }
  const total = fs.reduce((a, f) => a + f.saldo, 0);
  const lista = fs.map((f) => `• ${nombreFactura(f.numero)} del ${ddmmaaaa(f.fecha)}: ${formatearDinero(f.saldo)} (${vence(f)})`).join("\n");
  // El total al final, en negrita de WhatsApp (*…*) y separado por renglones vacíos (Ivana, 21/12).
  return `Hola ${p.cliente}, ¿cómo va? Te recuerdo que tenés pendientes ${fs.length} facturas:\n${lista}\n\n*Total: ${formatearDinero(total)}*\n\n${cierre}`;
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
