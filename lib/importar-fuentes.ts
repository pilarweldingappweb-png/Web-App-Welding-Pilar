import { cuitValido, normalizarCondicionIva, type FilaCruda } from "./importar-clientes";

/**
 * Clientes desde archivos que no son planillas (QA 14/12), sin servicios pagos ni IA:
 *  - facturas en PDF del Facturador Móvil / Comprobantes en línea de ARCA (texto con etiquetas fijas);
 *  - el .txt de ventas que exporta el Facturador Móvil (Régimen Informativo de Compras y Ventas, RG 3685);
 *  - otros PDF con una lista de texto (nombre, CUIT XX-XXXXXXXX-X, teléfono, dirección).
 * El texto del PDF lo saca pdf.js (lib/pdf-texto.ts): acá llegan renglones con sus celdas.
 */

/** Un renglón de texto del PDF; `celdas` separa lo que está lejos en el mismo renglón (columnas). */
export type Renglon = { texto: string; celdas: string[]; /** Dónde empieza cada celda (de izquierda a derecha). */ xs?: number[] };

export type ClienteLeido = { fila: FilaCruda; origen: string };

// ─── Facturas de ARCA ───────────────────────────────────────────────────────

const ETIQUETA_RECEPTOR = /Apellido\s+y\s+Nombre\s*\/\s*Raz[oó]n\s+Social\s*:/i;

/** Etiquetas de la factura: el valor de una termina donde empieza la siguiente. */
const ETIQUETAS = [
  "Apellido\\s+y\\s+Nombre\\s*\\/\\s*Raz[oó]n\\s+Social",
  "Raz[oó]n\\s+Social",
  "Condici[oó]n\\s+frente\\s+al\\s+IVA",
  "Domicilio\\s+Comercial",
  "Domicilio",
  "Condici[oó]n\\s+de\\s+venta",
  "Ingresos\\s+Brutos",
  "Fecha\\s+de\\s+Inicio\\s+de\\s+Actividades",
  "Punto\\s+de\\s+Venta",
  "Comp\\.\\s*Nro",
  "Fecha\\s+de\\s+Emisi[oó]n",
  "Per[ií]odo\\s+Facturado\\s+Desde",
  "Hasta",
  "Fecha\\s+de\\s+Vto\\.\\s+para\\s+el\\s+pago",
  "CUIT",
  "CUIL",
  "DNI",
  "CDI",
  "LE",
  "LC",
  "Pasaporte",
  "CI\\s+Extranjera",
  "Doc\\.(?:\\s*\\(Otro\\))?",
];
const SIGUIENTE = new RegExp(`\\s(?:${ETIQUETAS.join("|")})\\s*:`, "i");

/** Valor después de una etiqueta: hasta la próxima etiqueta o el fin del renglón. */
function valorDesde(texto: string, desde: number): string {
  const resto = texto.slice(desde);
  const finRenglon = resto.indexOf("\n");
  let v = finRenglon >= 0 ? resto.slice(0, finRenglon) : resto;
  const m = (" " + v).match(SIGUIENTE);
  if (m?.index !== undefined) v = v.slice(0, Math.max(0, m.index - 1 + 1));
  return v.replace(/\s+/g, " ").trim();
}

type Hallazgo = { pos: number; fin: number };
function todas(texto: string, re: RegExp): Hallazgo[] {
  const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
  return [...texto.matchAll(g)].map((m) => ({ pos: m.index, fin: m.index + m[0].length }));
}
const masCerca = <T extends Hallazgo>(lista: T[], pos: number) =>
  lista.reduce<T | null>((mejor, h) => (!mejor || Math.abs(h.pos - pos) < Math.abs(mejor.pos - pos) ? h : mejor), null);

/** ¿Es una factura (o nota de crédito/débito) de ARCA? */
export const esFacturaArca = (texto: string) => ETIQUETA_RECEPTOR.test(texto);

/**
 * El receptor de una página de factura de ARCA: razón social o apellido y nombre, CUIT/DNI, domicilio y
 * condición frente al IVA. El emisor (el negocio) también tiene CUIT, IVA y domicilio: se distingue porque
 * su bloque está junto a "Ingresos Brutos" y "Domicilio Comercial". Sin documento → null (consumidor final).
 */
export function receptorDeFactura(texto: string): { fila: FilaCruda; documento: string } | null {
  const etiqueta = todas(texto, ETIQUETA_RECEPTOR)[0];
  if (!etiqueta) return null;
  const nombre = valorDesde(texto, etiqueta.fin);

  // Documentos con su número; el del emisor es el CUIT más cercano a "Ingresos Brutos".
  const docs = [...texto.matchAll(/\b(CUIT|CUIL|DNI|CDI|LE|LC|Pasaporte|CI\s+Extranjera|Doc\.(?:\s*\(Otro\))?)\s*:\s*([0-9][0-9.\- ]{5,14}[0-9])/gi)].map((m) => ({
    pos: m.index,
    fin: m.index + m[0].length,
    tipo: m[1]!.toUpperCase().replace(/\s+/g, " "),
    numero: m[2]!.replace(/\D/g, ""),
  }));
  const ib = todas(texto, /Ingresos\s+Brutos\s*:/i)[0];
  const emisor = ib ? masCerca(docs.filter((d) => d.tipo === "CUIT"), ib.pos) : docs.find((d) => d.tipo === "CUIT");
  const candidatos = docs.filter((d) => d !== emisor && !(emisor && d.numero === emisor.numero && d.tipo === "CUIT"));
  const doc = masCerca(candidatos, etiqueta.pos);
  if (!doc || /^0+$/.test(doc.numero)) return null;
  if (!nombre && !doc) return null;

  const ivas = todas(texto, /Condici[oó]n\s+frente\s+al\s+IVA\s*:/i);
  const comercial = todas(texto, /Domicilio\s+Comercial\s*:/i)[0];
  const ivaEmisor = comercial ? masCerca(ivas, comercial.pos) : null;
  const iva = masCerca(
    ivas.filter((h) => h !== ivaEmisor || ivas.length === 1),
    etiqueta.pos,
  );
  const domicilios = todas(texto, /Domicilio(?!\s+Comercial)\s*:/i);
  const dom = masCerca(domicilios, etiqueta.pos);

  const fila: FilaCruda = { nombre };
  const esCuit = doc.numero.length === 11 && cuitValido(doc.numero);
  if (esCuit) fila.cuit = doc.numero;
  if (iva && (iva !== ivaEmisor || ivas.length === 1)) fila.condicionIva = normalizarCondicionIva(valorDesde(texto, iva.fin));
  if (dom) {
    const d = valorDesde(texto, dom.fin);
    // "Ruta 8 Km 50 - Pilar, Buenos Aires" → dirección "Ruta 8 Km 50" y localidad "Pilar".
    const m = d.match(/^(.*\S)\s+-\s+([^,-]+?)\s*(?:,\s*[^,]+)?$/);
    if (m) {
      fila.direccion = m[1]!;
      fila.localidad = m[2]!;
    } else if (d) fila.direccion = d;
  }
  if (!esCuit) fila.notas = `${doc.tipo === "DOC." ? "Documento" : doc.tipo} ${doc.numero}`;
  if (!fila.nombre) return null;
  return { fila, documento: esCuit ? doc.numero : `${doc.tipo}${doc.numero}` };
}

/**
 * Clientes de varias facturas (cada una puede tener ORIGINAL, DUPLICADO y TRIPLICADO): uno por documento,
 * sin repetir. Las páginas sin receptor con documento (consumidor final) no suman.
 */
export function clientesDeFacturas(paginas: { texto: string; origen: string }[]): { clientes: ClienteLeido[]; sinDocumento: number } {
  const vistos = new Set<string>();
  const clientes: ClienteLeido[] = [];
  let sinDocumento = 0;
  const contadas = new Set<string>();
  for (const p of paginas) {
    if (!esFacturaArca(p.texto)) continue;
    const r = receptorDeFactura(p.texto);
    if (!r) {
      // Una factura sin documento cuenta una vez aunque tenga tres copias.
      if (!contadas.has(p.origen)) sinDocumento++;
      contadas.add(p.origen);
      continue;
    }
    if (vistos.has(r.documento)) continue;
    vistos.add(r.documento);
    clientes.push({ fila: r.fila, origen: p.origen });
  }
  return { clientes, sinDocumento };
}

// ─── Otros PDF: lista de texto ─────────────────────────────────────────────

const CUIT_EN_TEXTO = /\b(\d{2})[- .]?(\d{8})[- .]?(\d)\b/;
const CUIT_CON_GUIONES = /\b\d{2}-\d{8}-\d\b/;
const TELEFONO = /(?:\+?54\s?9?\s?)?(?:\(?0?\d{2,4}\)?[\s-]?)?(?:15[\s-]?)?\d{3,4}[\s-]?\d{4}\b/;
const EMAIL = /[^@\s]+@[^@\s]+\.[^@\s]+/;

/**
 * Renglones de un PDF que no es factura. Si tiene una fila de encabezados con "Nombre" (o "Cliente",
 * "Razón social"), se arma una tabla con las celdas y la lee como una planilla. Si no, cada renglón con un
 * CUIT (XX-XXXXXXXX-X) es un cliente: el nombre es lo que viene antes y se reconocen teléfono, email y
 * dirección en lo que queda.
 */
export function tablaDeLista(renglones: Renglon[]): string[][] | null {
  const conEncabezado = renglones.findIndex((r) => r.celdas.length >= 2 && r.celdas.some((c) => /^(nombre|cliente|raz[oó]n social|apellido y nombre)/i.test(c.trim())));
  if (conEncabezado >= 0) {
    const enc = renglones[conEncabezado]!;
    const tabla: string[][] = [enc.celdas];
    for (const r of renglones.slice(conEncabezado + 1)) {
      // Pies de página, títulos sueltos: una sola celda no es una fila de la tabla.
      if (r.celdas.length < 2) continue;
      const fila = enc.celdas.map(() => "");
      r.celdas.forEach((c, i) => {
        // Cada celda va a la columna cuyo encabezado empieza más cerca a su izquierda (una celda vacía no corre las demás).
        let col = i;
        if (enc.xs && r.xs) {
          const x = r.xs[i]! + 8;
          col = 0;
          enc.xs.forEach((ex, j) => {
            if (ex <= x) col = j;
          });
        }
        if (col < fila.length) fila[col] = fila[col] ? `${fila[col]} ${c}` : c;
      });
      tabla.push(fila);
    }
    return tabla;
  }

  const filas: string[][] = [["Nombre", "CUIT", "Teléfono", "Email", "Dirección"]];
  for (const r of renglones) {
    const m = r.texto.match(CUIT_CON_GUIONES) ?? r.texto.match(CUIT_EN_TEXTO);
    if (!m || m.index === undefined) continue;
    const digitos = m[0].replace(/\D/g, "");
    if (!cuitValido(digitos)) continue;
    const celdas = r.celdas.length > 1 ? r.celdas : r.texto.split(/\s+[-–|;·]\s+|\s{2,}|\t/);
    let nombre = "";
    let telefono = "";
    let email = "";
    const resto: string[] = [];
    for (const c0 of celdas) {
      const c = c0.replace(m[0], "").trim().replace(/^[-–|·,;]+|[-–|·,;]+$/g, "").trim();
      if (!c) continue;
      if (!email && EMAIL.test(c)) email = c.match(EMAIL)![0];
      else if (!telefono && TELEFONO.test(c) && c.replace(/\D/g, "").length >= 8 && c.replace(/[\d\s()+-]/g, "").length <= 3) telefono = c;
      else if (!nombre && /[a-záéíóúñ]/i.test(c)) nombre = c;
      else resto.push(c);
    }
    if (nombre) filas.push([nombre, digitos, telefono, email, resto.join(", ")]);
  }
  return filas.length > 1 ? filas : null;
}

// ─── .txt de ventas del Facturador Móvil (RG 3685) ─────────────────────────

/**
 * Archivo de comprobantes de ventas del Régimen Informativo (RG 3685; el mismo diseño usa el Libro IVA
 * Digital): renglones de ancho fijo. Posiciones (desde 1): fecha 1–8, tipo 9–11, punto de venta 12–16,
 * número 17–36, número hasta 37–56, código de documento 57–58, número 59–78, apellido y nombre 79–108.
 * Códigos: 80 CUIT, 86 CUIL, 96 DNI, 99 sin identificar (consumidor final: no se carga).
 */
export function clientesDeTxtVentas(texto: string, archivo = "ventas.txt"): { clientes: ClienteLeido[]; renglones: number; sinDocumento: number } | null {
  const lineas = texto.split(/\r?\n/);
  const validas = lineas
    .map((l, i) => ({ l, i }))
    .filter(({ l }) => l.length >= 108 && /^\d{8}\d{3}\d{5}/.test(l));
  if (validas.length === 0 || validas.length < lineas.filter((l) => l.trim()).length / 2) return null;
  const vistos = new Set<string>();
  const clientes: ClienteLeido[] = [];
  let sinDocumento = 0;
  for (const { l, i } of validas) {
    const codigo = l.slice(56, 58);
    const numero = l.slice(58, 78).replace(/\D/g, "").replace(/^0+/, "");
    const nombre = l.slice(78, 108).trim().replace(/\s+/g, " ");
    if (codigo === "99" || !numero || !nombre) {
      sinDocumento++;
      continue;
    }
    const clave = `${codigo}-${numero}`;
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    const fila: FilaCruda = { nombre };
    if ((codigo === "80" || codigo === "86") && numero.length === 11) fila.cuit = numero;
    else fila.notas = `${codigo === "96" ? "DNI" : "Documento"} ${numero}`;
    clientes.push({ fila, origen: `${archivo}, renglón ${i + 1}` });
  }
  return { clientes, renglones: validas.length, sinDocumento };
}
