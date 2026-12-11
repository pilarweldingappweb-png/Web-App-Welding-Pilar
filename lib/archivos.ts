"use client";

import imageCompression from "browser-image-compression";
import { supabaseNavegador } from "./supabase/navegador";

type Bucket = "facturas" | "comprobantes" | "certificados";

/**
 * Sube una foto o un PDF a Storage (§10). Las fotos se achican antes de subir
 * (lado mayor 2000 px, ~0,8 MB) para que se lean nítidas sin gastar datos (prueba 6.2).
 */
export async function subirArchivo(bucket: Bucket, carpeta: string, archivo: File): Promise<string> {
  let final: File | Blob = archivo;
  let tipo = archivo.type || "application/octet-stream";
  if (archivo.type.startsWith("image/") && archivo.type !== "image/gif") {
    final = await imageCompression(archivo, { maxWidthOrHeight: 2000, maxSizeMB: 0.8, useWebWorker: true, fileType: "image/jpeg", initialQuality: 0.85 });
    tipo = "image/jpeg";
  }
  const extension = tipo === "application/pdf" ? "pdf" : tipo === "image/png" ? "png" : "jpg";
  const ruta = `${carpeta}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabaseNavegador().storage.from(bucket).upload(ruta, final, { contentType: tipo });
  if (error) throw error;
  return ruta;
}
