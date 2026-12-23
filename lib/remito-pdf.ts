import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { z } from "zod";
import { fechaCorta, hora } from "./fechas";
import { telefonoParaMostrar } from "./telefono";
import { numeroRemito } from "./whatsapp";

/** Datos del remito tal como los devuelve `datos_remito` en la base. */
export const esquemaDatosRemito = z.object({
  id: z.string(),
  numero: z.number(),
  token: z.string(),
  fecha: z.string(),
  pdf_path: z.string().nullable(),
  visita_id: z.string(),
  firmante: z.string().nullable(),
  firma_path: z.string().nullable(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  cliente: z.object({
    id: z.string(),
    nombre: z.string(),
    razon_social: z.string().nullable(),
    cuit: z.string().nullable(),
    direccion: z.string().nullable(),
    telefono_e164: z.string().nullable(),
  }),
  negocio: z.object({
    nombre: z.string(),
    telefono: z.string().nullable(),
    // Opcionales (auditoría 20/12, A-07): solo salen si están cargados en Configuración.
    direccion: z.string().nullable().optional(),
    cuit: z.string().nullable().optional(),
  }),
  items: z.array(
    z.object({
      codigo: z.string(),
      gas: z.string(),
      capacidad: z.string().nullable(),
      accion: z.enum(["entregado", "retirado"]),
    }),
  ),
});
export type DatosRemito = z.infer<typeof esquemaDatosRemito>;

// A4 en puntos y márgenes.
const ANCHO = 595.28;
const ALTO = 841.89;
const MARGEN = 48;
const MM = 72 / 25.4;
const TINTA = rgb(0.106, 0.114, 0.102);
const SUAVE = rgb(0.38, 0.4, 0.37);
const LINEA = rgb(0.82, 0.8, 0.76);

const SUBINDICES: Record<string, string> = { "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9" };

/** Las fuentes estándar del PDF solo tienen caracteres latinos: CO₂ → CO2 y se descarta lo que no entra. */
export function textoPdf(texto: string): string {
  return texto
    .replace(/[₀-₉]/g, (c) => SUBINDICES[c] ?? c)
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E -ÿ—–·•°³²€]/g, "");
}

type Fuentes = { normal: PDFFont; negrita: PDFFont; mono: PDFFont };

function escribir(pagina: PDFPage, texto: string, x: number, y: number, fuente: PDFFont, tamanio: number, color = TINTA) {
  pagina.drawText(textoPdf(texto), { x, y, size: tamanio, font: fuente, color });
}

/** Corta un texto para que entre en un ancho. */
function ajustar(texto: string, fuente: PDFFont, tamanio: number, ancho: number): string {
  let t = textoPdf(texto);
  if (fuente.widthOfTextAtSize(t, tamanio) <= ancho) return t;
  while (t.length > 1 && fuente.widthOfTextAtSize(`${t}…`, tamanio) > ancho) t = t.slice(0, -1);
  return `${t}…`;
}

/**
 * Remito A4 (§8.7.4): logo de 45 mm, datos del negocio, número en mono, fecha y hora, cliente,
 * tabla de tubos, firma con aclaración y "Documento no válido como factura" en el pie.
 */
export async function generarPdfRemito(
  datos: DatosRemito,
  logoPng: Uint8Array,
  firmaPng: Uint8Array | null,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Remito ${numeroRemito(datos.numero)}`);
  pdf.setAuthor(textoPdf(datos.negocio.nombre));
  pdf.setCreator(textoPdf(datos.negocio.nombre));
  const f: Fuentes = {
    normal: await pdf.embedFont(StandardFonts.Helvetica),
    negrita: await pdf.embedFont(StandardFonts.HelveticaBold),
    mono: await pdf.embedFont(StandardFonts.CourierBold),
  };
  // El logo propio puede ser PNG o JPG (§9.19); el de la marca es PNG.
  const esJpg = logoPng[0] === 0xff && logoPng[1] === 0xd8;
  const logo = esJpg ? await pdf.embedJpg(logoPng) : await pdf.embedPng(logoPng);
  const firma = firmaPng ? await pdf.embedPng(firmaPng) : null;
  const fecha = new Date(datos.fecha);

  let pagina = pdf.addPage([ANCHO, ALTO]);
  let y = ALTO - MARGEN;

  // Encabezado: logo a la izquierda, negocio y número a la derecha.
  const anchoLogo = 45 * MM;
  const altoLogo = (logo.height / logo.width) * anchoLogo;
  pagina.drawImage(logo, { x: MARGEN, y: y - altoLogo, width: anchoLogo, height: altoLogo });
  const derecha = ANCHO - MARGEN;
  const titulo = `REMITO N° ${numeroRemito(datos.numero)}`;
  escribir(pagina, titulo, derecha - f.mono.widthOfTextAtSize(textoPdf(titulo), 16), y - 14, f.mono, 16);
  const cuando = `${fechaCorta(fecha)} · ${hora(fecha)}`;
  escribir(pagina, cuando, derecha - f.normal.widthOfTextAtSize(textoPdf(cuando), 11), y - 32, f.normal, 11, SUAVE);
  y -= Math.max(altoLogo, 40) + 10;
  escribir(pagina, datos.negocio.nombre, MARGEN, y, f.negrita, 11);
  if (datos.negocio.telefono) escribir(pagina, `Tel. ${telefonoParaMostrar(datos.negocio.telefono)}`, MARGEN + 160, y, f.normal, 11, SUAVE);
  const extraNegocio = [datos.negocio.direccion, datos.negocio.cuit ? `CUIT ${datos.negocio.cuit}` : null].filter((l): l is string => Boolean(l));
  if (extraNegocio.length > 0) {
    y -= 15;
    escribir(pagina, ajustar(extraNegocio.join(" · "), f.normal, 10, derecha - MARGEN), MARGEN, y, f.normal, 10, SUAVE);
  }
  y -= 18;
  pagina.drawLine({ start: { x: MARGEN, y }, end: { x: derecha, y }, thickness: 1, color: LINEA });
  y -= 24;

  // Cliente
  escribir(pagina, "Cliente", MARGEN, y, f.normal, 10, SUAVE);
  y -= 16;
  escribir(pagina, ajustar(datos.cliente.razon_social || datos.cliente.nombre, f.negrita, 13, derecha - MARGEN), MARGEN, y, f.negrita, 13);
  y -= 16;
  const lineasCliente = [
    datos.cliente.razon_social && datos.cliente.razon_social !== datos.cliente.nombre ? datos.cliente.nombre : null,
    datos.cliente.direccion,
    datos.cliente.cuit ? `CUIT ${datos.cliente.cuit}` : null,
  ].filter((l): l is string => Boolean(l));
  for (const l of lineasCliente) {
    escribir(pagina, ajustar(l, f.normal, 11, derecha - MARGEN), MARGEN, y, f.normal, 11);
    y -= 15;
  }
  y -= 14;

  // Tabla de tubos
  const columnas = [MARGEN, MARGEN + 150, MARGEN + 300, MARGEN + 390];
  const encabezado = (p: PDFPage, yy: number) => {
    ["Código", "Gas", "Capacidad", "Movimiento"].forEach((t, i) => escribir(p, t, columnas[i] ?? MARGEN, yy, f.negrita, 10, SUAVE));
    p.drawLine({ start: { x: MARGEN, y: yy - 6 }, end: { x: derecha, y: yy - 6 }, thickness: 1, color: LINEA });
  };
  encabezado(pagina, y);
  y -= 24;
  for (const item of datos.items) {
    if (y < 220) {
      pagina = pdf.addPage([ANCHO, ALTO]);
      y = ALTO - MARGEN;
      encabezado(pagina, y);
      y -= 24;
    }
    escribir(pagina, item.codigo, columnas[0] ?? MARGEN, y, f.mono, 11);
    escribir(pagina, ajustar(item.gas, f.normal, 11, 140), columnas[1] ?? MARGEN, y, f.normal, 11);
    escribir(pagina, item.capacidad ?? "—", columnas[2] ?? MARGEN, y, f.normal, 11);
    escribir(pagina, item.accion === "entregado" ? "Entregado" : "Retirado", columnas[3] ?? MARGEN, y, f.negrita, 11);
    y -= 20;
  }
  const entregados = datos.items.filter((i) => i.accion === "entregado").length;
  const retirados = datos.items.length - entregados;
  y -= 4;
  escribir(pagina, `Entregados: ${entregados} · Retirados: ${retirados}`, MARGEN, y, f.normal, 10, SUAVE);
  y -= 36;

  // Firma
  escribir(pagina, "Firma de quien recibe", MARGEN, y, f.normal, 10, SUAVE);
  y -= 8;
  const altoFirma = 90;
  if (firma) {
    const escala = Math.min(220 / firma.width, altoFirma / firma.height);
    pagina.drawImage(firma, { x: MARGEN, y: y - firma.height * escala, width: firma.width * escala, height: firma.height * escala });
  } else if (!datos.firma_path) {
    escribir(pagina, "Sin firma", MARGEN, y - altoFirma / 2, f.negrita, 12);
  }
  y -= altoFirma + 6;
  pagina.drawLine({ start: { x: MARGEN, y }, end: { x: MARGEN + 240, y }, thickness: 1, color: TINTA });
  y -= 14;
  escribir(pagina, `Aclaración: ${datos.firmante ?? ""}`, MARGEN, y, f.normal, 11);

  // Pie en cada página
  for (const p of pdf.getPages()) {
    escribir(p, "Documento no válido como factura", MARGEN, MARGEN - 16, f.negrita, 10, SUAVE);
  }

  return pdf.save();
}
