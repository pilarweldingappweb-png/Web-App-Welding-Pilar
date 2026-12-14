import { z } from "zod";
import { leerPrecio } from "./dinero";
import { formatearCuit } from "./esquemas-cliente";

export { leerPrecio };
import { normalizarTelefono } from "./telefono";

/**
 * Cargar varios clientes (Tarea 5, pruebas 5.14–5.18; ampliado en la QA del 14/12).
 * Lee CSV (con ; o , y en UTF-8 o Latin-1) y filas ya sacadas de un .xlsx o de un PDF con tabla, reconoce
 * los encabezados con o sin tilde y en cualquier orden, deja elegir qué es cada columna desconocida, y
 * marca cada fila como nueva, repetida o para revisar. Las facturas de ARCA y el .txt de ventas del
 * Facturador Móvil llegan ya como filas (lib/importar-fuentes.ts).
 */

/** Columnas de la planilla modelo, en orden. */
export const COLUMNAS = [
  "Nombre",
  "Teléfono",
  "Dirección",
  "Localidad",
  "CUIT",
  "Condición frente al IVA",
  "Email",
  "Contacto",
  "¿Paga alquiler? (Sí/No)",
  "Precio de alquiler propio",
  "Link de Google Maps",
  "Notas",
] as const;

export type Campo =
  | "nombre"
  | "telefono"
  | "direccion"
  | "localidad"
  | "cuit"
  | "condicionIva"
  | "email"
  | "contacto"
  | "razonSocial"
  | "pagaAlquiler"
  | "precioAlquiler"
  | "maps"
  | "notas";

/** Cómo se llama cada campo en la pantalla (selector "Esta columna es"). */
export const NOMBRE_CAMPO: Record<Campo, string> = {
  nombre: "Nombre",
  telefono: "Teléfono",
  direccion: "Dirección",
  localidad: "Localidad",
  cuit: "CUIT",
  condicionIva: "Condición frente al IVA",
  email: "Email",
  contacto: "Contacto",
  razonSocial: "Razón social",
  pagaAlquiler: "¿Paga alquiler?",
  precioAlquiler: "Precio de alquiler propio",
  maps: "Link de Google Maps",
  notas: "Notas",
};

/** "Metalúrgica Fernández S.R.L." → "metalurgica fernandez". Igual que public.normalizar_nombre_cliente(). */
export function normalizarNombre(nombre: string): string {
  return nombre
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\b(s\.?\s*r\.?\s*l|s\.?\s*a\.?\s*s|s\.?\s*a|s\.?\s*h|s\.?\s*c)\.?(?=\s|$)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Encabezado sin tildes, signos ni espacios: la clave con la que se recuerda qué es cada columna. */
export const plano = (t: string) => normalizarNombre(t).replace(/\s/g, "");

/** Qué campo es cada encabezado: con o sin tilde, mayúsculas o minúsculas, y algunos nombres comunes. */
const SINONIMOS: Record<Campo, string[]> = {
  nombre: ["nombre", "cliente", "nombredelcliente", "nombreorazonsocial", "apellidoynombre", "apellidoynombrerazonsocial", "razonsocialapellidoynombre", "denominacion"],
  razonSocial: ["razonsocial"],
  telefono: ["telefono", "tel", "celular", "cel", "whatsapp", "telefonowhatsapp", "movil", "telefonos"],
  direccion: ["direccion", "domicilio", "calle", "ubicacion", "domiciliocomercial"],
  localidad: ["localidad", "ciudad", "partido", "barrio"],
  cuit: ["cuit", "cuil", "cuitcuil", "nrocuit", "numerodecuit", "documento", "nrodocumento"],
  condicionIva: ["condicionfrentealiva", "condicioniva", "iva", "condiciondeiva", "categoriaiva", "situacioniva"],
  email: ["email", "mail", "correo", "correoelectronico", "e-mail"],
  contacto: ["contacto", "personadecontacto", "encargado"],
  pagaAlquiler: ["pagaalquiler", "pagaalquilersino", "alquiler"],
  precioAlquiler: ["preciodealquilerpropio", "precioalquiler", "preciodealquiler", "alquilerpropio", "preciopropio", "alquilermensual"],
  maps: ["linkdegooglemaps", "googlemaps", "maps", "linkmaps", "mapa", "linkdelmapa"],
  notas: ["notas", "nota", "observaciones", "comentarios", "obs"],
};

export function campoDeEncabezado(encabezado: string): Campo | null {
  const p = plano(encabezado);
  if (!p) return null;
  for (const [campo, lista] of Object.entries(SINONIMOS) as [Campo, string[]][]) if (lista.includes(p)) return campo;
  return null;
}

/** Texto del archivo: UTF-8 si es válido; si no, Latin-1 (Excel en Windows guarda CSV así). */
export function decodificar(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^﻿/, "");
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** CSV con ; o , (el que más aparezca en el primer renglón), con comillas y saltos dentro de comillas. */
export function leerCsv(texto: string): string[][] {
  const primera = texto.split(/\r?\n/, 1)[0] ?? "";
  const sep = (primera.match(/;/g)?.length ?? 0) >= (primera.match(/,/g)?.length ?? 0) ? ";" : ",";
  const filas: string[][] = [];
  let fila: string[] = [];
  let celda = "";
  let comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]!;
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') {
        celda += '"';
        i++;
      } else if (c === '"') comillas = false;
      else celda += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) {
      fila.push(celda);
      celda = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      fila.push(celda);
      filas.push(fila);
      fila = [];
      celda = "";
    } else celda += c;
  }
  if (celda !== "" || fila.length) {
    fila.push(celda);
    filas.push(fila);
  }
  return filas;
}

export type FilaCruda = Partial<Record<Campo, string>>;

/** Lo que se puede elegir para una columna desconocida. */
export type Destino = Campo | "ignorar";

/** Una columna de la planilla que no se reconoció sola. */
export type ColumnaDesconocida = { indice: number; encabezado: string; clave: string; ejemplo: string };

/** Planilla leída: la fila de encabezados, las de datos y qué columnas hay que preguntar. */
export type Tabla = {
  encabezados: string[];
  columnas: (Campo | null)[];
  datos: string[][];
  renglones: number[];
  desconocidas: ColumnaDesconocida[];
};

/**
 * Listados que exportan algunos sistemas con todo en una sola columna y los datos alineados con espacios
 * ("CUIT           RAZON SOCIAL" / "30716993759    ACOSTA HNOS S.R.L."): se separan donde hay 2 o más espacios.
 * Lo que sobre a la derecha se junta en la última columna. Si la tabla ya tiene columnas, queda igual.
 */
export function columnasPorEspacios(tabla: string[][]): string[][] {
  const llenas = tabla.filter((f) => f.some((c) => c.trim() !== ""));
  if (!llenas.length || llenas.some((f) => f.filter((c) => c.trim() !== "").length > 1)) return tabla;
  const partir = (t: string) => t.trim().split(/\s{2,}/);
  const encabezado = llenas.find((f) => partir(f.find((c) => c.trim()) ?? "").length > 1);
  if (!encabezado) return tabla;
  const n = partir(encabezado.find((c) => c.trim())!).length;
  return tabla.map((f) => {
    const texto = f.find((c) => c.trim() !== "");
    if (texto === undefined) return [];
    const partes = partir(texto);
    return partes.length > n ? [...partes.slice(0, n - 1), partes.slice(n - 1).join(" ")] : partes;
  });
}

/**
 * De la tabla (primera fila con encabezados) a una planilla para revisar. Se saltea el renglón de explicación
 * de la planilla modelo y las filas vacías. Devuelve null si no hay columna de nombre (o de razón social).
 */
export function analizarTabla(entrada: string[][]): Tabla | null {
  const tabla = columnasPorEspacios(entrada);
  const inicio = tabla.findIndex((f) => f.some((c) => campoDeEncabezado(c) === "nombre" || campoDeEncabezado(c) === "razonSocial"));
  if (inicio < 0) return null;
  const encabezados = tabla[inicio]!.map((c) => c.trim());
  const columnas = encabezados.map(campoDeEncabezado);
  const datos: string[][] = [];
  const renglones: number[] = [];
  for (let i = inicio + 1; i < tabla.length; i++) {
    const r = tabla[i]!;
    if (r.every((c) => c.trim() === "")) continue;
    // Renglón de ayuda de la planilla modelo ("Obligatorio", "Con código de área"…).
    if (r.some((c) => /^(obligatorio|opcional)\b/i.test(c.trim()))) continue;
    datos.push(r.map((c) => c.trim()));
    renglones.push(i + 1);
  }
  const desconocidas = encabezados.flatMap((e, j) =>
    columnas[j] === null && datos.some((d) => (d[j] ?? "") !== "")
      ? [{ indice: j, encabezado: e || `Columna ${j + 1}`, clave: plano(e) || `columna${j + 1}`, ejemplo: datos.find((d) => (d[j] ?? "") !== "")?.[j] ?? "" }]
      : [],
  );
  return { encabezados, columnas, datos, renglones, desconocidas };
}

/**
 * Filas por campo según lo elegido para cada columna desconocida (`elegido`: clave → destino; sin elegir,
 * va a Notas para no perder nada). Lo que va a Notas lleva el encabezado: "Vendedor: Juan".
 */
export function filasDeTabla(t: Tabla, elegido: Record<string, Destino> = {}): FilaCruda[] {
  const destinos: (Destino | null)[] = t.columnas.map((c, j) => {
    if (c) return c;
    const d = t.desconocidas.find((x) => x.indice === j);
    return d ? (elegido[d.clave] ?? "notas") : null;
  });
  return t.datos.map((r) => {
    const fila: FilaCruda = {};
    const notas: string[] = [];
    destinos.forEach((destino, j) => {
      const v = (r[j] ?? "").trim();
      if (!destino || destino === "ignorar" || !v) return;
      if (destino === "notas" && t.columnas[j] !== "notas") notas.push(`${t.encabezados[j] || `Columna ${j + 1}`}: ${v}`);
      else if (destino === "notas") notas.unshift(v);
      else if (!fila[destino]) fila[destino] = v;
    });
    if (notas.length) fila.notas = notas.join(" · ");
    return fila;
  });
}

/** Compatibilidad: la tabla sin columnas desconocidas elegidas (todo lo desconocido a Notas). */
export function filasDesdeTabla(tabla: string[][]): { filas: FilaCruda[]; renglones: number[] } | null {
  const t = analizarTabla(tabla);
  return t ? { filas: filasDeTabla(t), renglones: t.renglones } : null;
}

export type EstadoFila = "nuevo" | "existe" | "revisar";

/** Un cliente que ya está en la base, con lo que tiene cargado (para ofrecer completar lo que falta). */
export type ClienteExistente = {
  id: string;
  nombre: string;
  cuit: string | null;
  direccion: string | null;
  telefono: string | null;
  email: string | null;
  localidad: string | null;
  condicionIva: string | null;
  razonSocial: string | null;
  contacto: string | null;
  conUbicacion: boolean;
};

export type Existentes = { porNombre: Map<string, ClienteExistente>; porCuit: Map<string, ClienteExistente> };

export function indexarExistentes(lista: ClienteExistente[]): Existentes {
  const porNombre = new Map<string, ClienteExistente>();
  const porCuit = new Map<string, ClienteExistente>();
  for (const c of lista) {
    porNombre.set(normalizarNombre(c.nombre), c);
    const d = (c.cuit ?? "").replace(/\D/g, "");
    if (d.length === 11) porCuit.set(d, c);
  }
  return { porNombre, porCuit };
}

/** Datos que el archivo trae y al cliente que ya existe le faltan (se completan sin pisar nada). */
export type Completar = {
  id: string;
  cuit?: string;
  direccion?: string;
  telefono?: string;
  email?: string;
  localidad?: string;
  condicion_iva?: string;
  razon_social?: string;
  contacto?: string;
  lat?: number;
  lng?: number;
};

export type FilaRevisada = {
  /** "Renglón 5", "factura-12.pdf", "ventas.txt, renglón 3". */
  origen: string;
  nombre: string;
  telefonoOriginal: string;
  telefono: string | null;
  direccion: string;
  localidad: string;
  cuit: string;
  condicionIva: string;
  email: string;
  contacto: string;
  razonSocial: string;
  pagaAlquiler: boolean;
  precioAlquiler: number | null;
  lat: number | null;
  lng: number | null;
  notas: string;
  estado: EstadoFila;
  motivos: string[];
  /** Avisos que no frenan la carga (teléfono que no se entiende: se guarda vacío). */
  avisos: string[];
  /** Si ya existe y el archivo trae datos que le faltan: cuáles (para "Completar los datos que faltan"). */
  completar: Completar | null;
  faltan: string[];
};

const SI = new Set(["si", "s", "x", "1", "true", "verdadero", "paga"]);

export const cuitValido = (d: string) => {
  if (!/^\d{11}$/.test(d)) return false;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((a, p, i) => a + p * Number(d[i]), 0);
  const v = 11 - (suma % 11);
  return (v === 11 ? 0 : v === 10 ? 9 : v) === Number(d[10]);
};

/**
 * Latitud y longitud de un link de Google Maps: "@-34.45,-58.91", "?q=-34.45,-58.91", "!3d-34.45!4d-58.91",
 * "ll=" o "query=". Los links cortos (maps.app.goo.gl) se resuelven antes en el servidor (/api/maps).
 */
export function coordenadasDeMaps(link: string): { lat: number; lng: number } | null {
  let t = link.trim();
  try {
    t = decodeURIComponent(t);
  } catch {
    // Sigue con el texto como vino.
  }
  const num = "(-?\\d{1,3}\\.\\d+)";
  const patrones = [
    new RegExp(`!3d${num}!4d${num}`),
    new RegExp(`@${num},${num}`),
    new RegExp(`[?&](?:q|query|ll|destination|center)=(?:loc:)?${num},\\s*${num}`),
    new RegExp(`^${num},\\s*${num}$`),
  ];
  for (const p of patrones) {
    const m = t.match(p);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
    }
  }
  return null;
}

export const esLinkCortoDeMaps = (t: string) => /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(t.trim());

/** "IVA Responsable Inscripto" → "Responsable Inscripto"; lo que no se reconoce queda como vino. */
export function normalizarCondicionIva(t: string): string {
  const p = plano(t);
  if (!p) return "";
  if (p.includes("inscripto")) return "Responsable Inscripto";
  if (p.includes("monotrib")) return "Monotributo";
  if (p.includes("exento")) return "Exento";
  if (p.includes("consumidorfinal")) return "Consumidor Final";
  if (p.includes("noresponsable")) return "No Responsable";
  if (p.includes("nocategorizado")) return "Sujeto no categorizado";
  return t.trim().slice(0, 60);
}

export const CONDICIONES_IVA = ["Responsable Inscripto", "Monotributo", "Exento", "Consumidor Final", "No Responsable", "Sujeto no categorizado"] as const;

const emailValido = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && e.length <= 120;

/**
 * Revisa las filas contra la base (nombres normalizados y CUIT ya cargados) y entre sí.
 * La primera aparición dentro del archivo gana; las demás quedan "Ya existe (se saltea)".
 */
export function revisarFilas(filas: FilaCruda[], origenes: string[], existentes: Existentes): FilaRevisada[] {
  const vistosNombre = new Set<string>();
  const vistosCuit = new Set<string>();
  return filas.map((f, i) => revisarUna(f, origenes[i] ?? `Renglón ${i + 2}`, existentes, vistosNombre, vistosCuit));
}

export function revisarUna(
  f: FilaCruda,
  origen: string,
  existentes: Existentes,
  vistosNombre = new Set<string>(),
  vistosCuit = new Set<string>(),
): FilaRevisada {
  const nombre = (f.nombre ?? f.razonSocial ?? "").trim().slice(0, 80);
  const motivos: string[] = [];
  const avisos: string[] = [];
  const telefonoOriginal = (f.telefono ?? "").trim();
  const telefono = telefonoOriginal ? normalizarTelefono(telefonoOriginal) : null;
  if (telefonoOriginal && !telefono) avisos.push("El teléfono no se entiende: se guarda vacío.");
  const cuitDigitos = (f.cuit ?? "").replace(/\D/g, "");
  // Persona sin CUIT (consumidor final): un DNI de 7 u 8 dígitos no es un error, se guarda en las notas.
  const dni = /^\d{7,8}$/.test(cuitDigitos) ? cuitDigitos : null;
  if (dni) avisos.push("Tiene DNI y no CUIT: el DNI queda en las notas.");
  else if (f.cuit && !cuitValido(cuitDigitos)) motivos.push("El CUIT está mal escrito.");
  if (!nombre) motivos.push("Falta el nombre.");
  const emailCrudo = (f.email ?? "").trim().toLowerCase();
  const email = emailValido(emailCrudo) ? emailCrudo : "";
  if (emailCrudo && !email) avisos.push("El email no se entiende: se guarda vacío.");
  const precioCrudo = (f.precioAlquiler ?? "").trim();
  const precioAlquiler = precioCrudo ? leerPrecio(precioCrudo) : null;
  if (precioCrudo && precioAlquiler === null) avisos.push("El precio de alquiler no se entiende: se guarda vacío.");
  const maps = (f.maps ?? "").trim();
  const coords = maps ? coordenadasDeMaps(maps) : null;
  if (maps && !coords) avisos.push("No se pudo sacar la ubicación del link de Google Maps.");

  const fila: FilaRevisada = {
    origen,
    nombre,
    telefonoOriginal,
    telefono,
    direccion: (f.direccion ?? "").trim().slice(0, 120),
    localidad: (f.localidad ?? "").trim().slice(0, 80),
    cuit: cuitDigitos.length === 11 ? formatearCuit(cuitDigitos) : dni ? "" : (f.cuit ?? "").trim(),
    condicionIva: normalizarCondicionIva(f.condicionIva ?? ""),
    email,
    contacto: (f.contacto ?? "").trim().slice(0, 60),
    razonSocial: f.nombre ? (f.razonSocial ?? "").trim().slice(0, 120) : "",
    pagaAlquiler: SI.has(plano(f.pagaAlquiler ?? "")) || precioAlquiler !== null,
    precioAlquiler,
    lat: coords?.lat ?? null,
    lng: coords?.lng ?? null,
    notas: [dni ? `DNI ${dni}` : "", (f.notas ?? "").trim()].filter(Boolean).join(" · ").slice(0, 500),
    estado: motivos.length ? "revisar" : "nuevo",
    motivos,
    avisos,
    completar: null,
    faltan: [],
  };
  if (fila.estado !== "nuevo") return fila;

  const norm = normalizarNombre(nombre);
  const cuitOk = cuitValido(cuitDigitos) ? cuitDigitos : null;
  const yaEsta = (cuitOk ? existentes.porCuit.get(cuitOk) : undefined) ?? existentes.porNombre.get(norm);
  if (yaEsta) {
    fila.estado = "existe";
    motivos.push("Ya está cargado.");
    completarDatos(fila, yaEsta);
  } else if (vistosNombre.has(norm) || (cuitOk && vistosCuit.has(cuitOk))) {
    fila.estado = "existe";
    motivos.push("Está repetido en el archivo.");
  } else {
    vistosNombre.add(norm);
    if (cuitOk) vistosCuit.add(cuitOk);
  }
  return fila;
}

/** Qué le falta al cliente que ya existe y el archivo trae. Nunca pisa lo que ya tiene. */
function completarDatos(f: FilaRevisada, c: ClienteExistente) {
  const comp: Completar = { id: c.id };
  const faltan: string[] = [];
  const sumar = <K extends keyof Completar>(clave: K, valor: Completar[K] | "" | null, actual: string | null, texto: string) => {
    if (valor === "" || valor === null || valor === undefined || (actual ?? "").trim() !== "") return;
    comp[clave] = valor;
    faltan.push(texto);
  };
  sumar("cuit", /^\d{2}-\d{8}-\d$/.test(f.cuit) ? f.cuit : null, c.cuit, "CUIT");
  sumar("direccion", f.direccion, c.direccion, "dirección");
  sumar("telefono", f.telefono, c.telefono, "teléfono");
  sumar("email", f.email, c.email, "email");
  sumar("localidad", f.localidad, c.localidad, "localidad");
  sumar("condicion_iva", f.condicionIva, c.condicionIva, "condición frente al IVA");
  sumar("razon_social", f.razonSocial, c.razonSocial, "razón social");
  sumar("contacto", f.contacto, c.contacto, "contacto");
  if (f.lat !== null && f.lng !== null && !c.conUbicacion) {
    comp.lat = f.lat;
    comp.lng = f.lng;
    faltan.push("ubicación");
  }
  if (faltan.length) {
    f.completar = comp;
    f.faltan = faltan;
  }
}

/** Lo que va a importar_clientes(jsonb): validado con zod antes de mandarlo. */
export const esquemaImportacion = z
  .array(
    z.object({
      nombre: z.string().trim().min(1).max(80),
      telefono: z
        .string()
        .regex(/^\+54\d{10,11}$/)
        .nullable(),
      direccion: z.string().max(120).nullable(),
      localidad: z.string().max(80).nullable(),
      cuit: z
        .string()
        .regex(/^\d{2}-\d{8}-\d$/)
        .nullable(),
      condicion_iva: z.string().max(60).nullable(),
      email: z.string().max(120).nullable(),
      contacto: z.string().max(60).nullable(),
      razon_social: z.string().max(120).nullable(),
      paga_alquiler: z.boolean(),
      alquiler_mes_propio: z.number().nonnegative().nullable(),
      lat: z.number().min(-90).max(90).nullable(),
      lng: z.number().min(-180).max(180).nullable(),
      notas: z.string().max(500).nullable(),
    }),
  )
  .min(1)
  .max(2000);

export function paraImportar(filas: FilaRevisada[]): z.infer<typeof esquemaImportacion> {
  return esquemaImportacion.parse(
    filas.map((f) => ({
      nombre: f.nombre,
      telefono: f.telefono,
      direccion: f.direccion || null,
      localidad: f.localidad || null,
      cuit: /^\d{2}-\d{8}-\d$/.test(f.cuit) ? f.cuit : null,
      condicion_iva: f.condicionIva || null,
      email: f.email || null,
      contacto: f.contacto || null,
      razon_social: f.razonSocial || null,
      paga_alquiler: f.pagaAlquiler,
      alquiler_mes_propio: f.precioAlquiler,
      lat: f.lat,
      lng: f.lng,
      notas: f.notas || null,
    })),
  );
}

/** Lo que va a completar_clientes(jsonb). */
export const esquemaCompletar = z
  .array(
    z.object({
      id: z.uuid(),
      cuit: z.string().regex(/^\d{2}-\d{8}-\d$/).optional(),
      direccion: z.string().max(120).optional(),
      telefono: z.string().regex(/^\+54\d{10,11}$/).optional(),
      email: z.string().max(120).optional(),
      localidad: z.string().max(80).optional(),
      condicion_iva: z.string().max(60).optional(),
      razon_social: z.string().max(120).optional(),
      contacto: z.string().max(60).optional(),
      lat: z.number().min(-90).max(90).optional(),
      lng: z.number().min(-180).max(180).optional(),
    }),
  )
  .max(2000);
