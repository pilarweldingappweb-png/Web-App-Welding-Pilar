import { z } from "zod";
import { formatearCuit } from "./esquemas-cliente";
import { normalizarTelefono } from "./telefono";

/**
 * Cargar varios clientes desde una planilla (Tarea 5, pruebas 5.14–5.18).
 * Lee CSV (con ; o , y en UTF-8 o Latin-1) y filas ya sacadas de un .xlsx, reconoce los encabezados
 * con o sin tilde y en cualquier orden, y marca cada fila como nueva, repetida o para revisar.
 */

export const COLUMNAS = ["Nombre", "Teléfono", "Dirección", "CUIT", "Contacto", "¿Paga alquiler? (Sí/No)", "Notas"] as const;

export type Campo = "nombre" | "telefono" | "direccion" | "cuit" | "contacto" | "pagaAlquiler" | "notas";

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

const plano = (t: string) => normalizarNombre(t).replace(/\s/g, "");

/** Qué campo es cada encabezado: con o sin tilde, mayúsculas o minúsculas, y algunos nombres comunes. */
const SINONIMOS: Record<Campo, string[]> = {
  nombre: ["nombre", "cliente", "nombredelcliente", "razonsocial", "nombreorazonsocial"],
  telefono: ["telefono", "tel", "celular", "cel", "whatsapp", "telefonowhatsapp", "movil"],
  direccion: ["direccion", "domicilio", "calle", "ubicacion"],
  cuit: ["cuit", "cuil", "cuitcuil"],
  contacto: ["contacto", "personadecontacto", "encargado"],
  pagaAlquiler: ["pagaalquiler", "pagaalquilersino", "alquiler"],
  notas: ["notas", "nota", "observaciones", "comentarios"],
};

export function campoDeEncabezado(encabezado: string): Campo | null {
  const p = plano(encabezado);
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

/**
 * De la tabla (primera fila con encabezados) a filas por campo. Se saltea el renglón de explicación
 * de la planilla modelo y las filas vacías. Devuelve null si no hay columna "Nombre".
 */
export function filasDesdeTabla(tabla: string[][]): { filas: FilaCruda[]; renglones: number[] } | null {
  const inicio = tabla.findIndex((f) => f.some((c) => campoDeEncabezado(c) === "nombre"));
  if (inicio < 0) return null;
  const columnas = tabla[inicio]!.map(campoDeEncabezado);
  const filas: FilaCruda[] = [];
  const renglones: number[] = [];
  for (let i = inicio + 1; i < tabla.length; i++) {
    const r = tabla[i]!;
    if (r.every((c) => c.trim() === "")) continue;
    // Renglón de ayuda de la planilla modelo ("Obligatorio", "Con código de área"…).
    if (r.some((c) => /^(obligatorio|opcional)\b/i.test(c.trim()))) continue;
    const fila: FilaCruda = {};
    columnas.forEach((campo, j) => {
      const v = (r[j] ?? "").trim();
      if (campo && v) fila[campo] = v;
    });
    filas.push(fila);
    renglones.push(i + 1);
  }
  return { filas, renglones };
}

export type EstadoFila = "nuevo" | "existe" | "revisar";

export type FilaRevisada = {
  renglon: number;
  nombre: string;
  telefonoOriginal: string;
  telefono: string | null;
  direccion: string;
  cuit: string;
  contacto: string;
  pagaAlquiler: boolean;
  notas: string;
  estado: EstadoFila;
  motivos: string[];
  /** Avisos que no frenan la carga (teléfono que no se entiende: se guarda vacío). */
  avisos: string[];
};

const SI = new Set(["si", "s", "x", "1", "true", "verdadero", "paga"]);

const cuitValido = (d: string) => {
  if (!/^\d{11}$/.test(d)) return false;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((a, p, i) => a + p * Number(d[i]), 0);
  const v = 11 - (suma % 11);
  return (v === 11 ? 0 : v === 10 ? 9 : v) === Number(d[10]);
};

/**
 * Revisa las filas contra la base (nombres normalizados y CUIT ya cargados) y entre sí.
 * La primera aparición dentro del archivo gana; las demás quedan "Ya existe (se saltea)".
 */
export function revisarFilas(filas: FilaCruda[], renglones: number[], existentes: { nombres: Set<string>; cuits: Set<string> }): FilaRevisada[] {
  const vistosNombre = new Set<string>();
  const vistosCuit = new Set<string>();
  return filas.map((f, i) => revisarUna(f, renglones[i] ?? i + 2, existentes, vistosNombre, vistosCuit));
}

export function revisarUna(
  f: FilaCruda,
  renglon: number,
  existentes: { nombres: Set<string>; cuits: Set<string> },
  vistosNombre = new Set<string>(),
  vistosCuit = new Set<string>(),
): FilaRevisada {
  const nombre = (f.nombre ?? "").trim().slice(0, 80);
  const motivos: string[] = [];
  const avisos: string[] = [];
  const telefonoOriginal = (f.telefono ?? "").trim();
  const telefono = telefonoOriginal ? normalizarTelefono(telefonoOriginal) : null;
  if (telefonoOriginal && !telefono) avisos.push("El teléfono no se entiende: se guarda vacío.");
  const cuitDigitos = (f.cuit ?? "").replace(/\D/g, "");
  if (f.cuit && !cuitValido(cuitDigitos)) motivos.push("El CUIT está mal escrito.");
  if (!nombre) motivos.push("Falta el nombre.");
  const norm = normalizarNombre(nombre);
  let estado: EstadoFila = motivos.length ? "revisar" : "nuevo";
  if (estado === "nuevo") {
    const cuitOk = cuitDigitos.length === 11 ? cuitDigitos : null;
    if (existentes.nombres.has(norm) || (cuitOk && existentes.cuits.has(cuitOk))) {
      estado = "existe";
      motivos.push("Ya está cargado.");
    } else if (vistosNombre.has(norm) || (cuitOk && vistosCuit.has(cuitOk))) {
      estado = "existe";
      motivos.push("Está repetido en la planilla.");
    } else {
      vistosNombre.add(norm);
      if (cuitOk) vistosCuit.add(cuitOk);
    }
  }
  return {
    renglon,
    nombre,
    telefonoOriginal,
    telefono,
    direccion: (f.direccion ?? "").trim().slice(0, 120),
    cuit: cuitDigitos.length === 11 ? formatearCuit(cuitDigitos) : (f.cuit ?? "").trim(),
    contacto: (f.contacto ?? "").trim().slice(0, 60),
    pagaAlquiler: SI.has(plano(f.pagaAlquiler ?? "")),
    notas: (f.notas ?? "").trim().slice(0, 500),
    estado,
    motivos,
    avisos,
  };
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
      cuit: z
        .string()
        .regex(/^\d{2}-\d{8}-\d$/)
        .nullable(),
      contacto: z.string().max(60).nullable(),
      paga_alquiler: z.boolean(),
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
      cuit: /^\d{2}-\d{8}-\d$/.test(f.cuit) ? f.cuit : null,
      contacto: f.contacto || null,
      paga_alquiler: f.pagaAlquiler,
      notas: f.notas || null,
    })),
  );
}
