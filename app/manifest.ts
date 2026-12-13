import type { MetadataRoute } from "next";
import { CAMPO_ARCHIVOS, RUTA_COMPARTIR, TIPOS_ACEPTADOS } from "@/lib/compartidos";

/**
 * "Compartir hacia la app" (solo Android con la app instalada): la app aparece en el menú Compartir
 * de otras apps (por ejemplo, el Facturador Móvil) y recibe el PDF o la foto de la factura.
 * El tipo de Next espera `File` en `files`; el estándar pide nombre del campo y tipos aceptados.
 */
type CompartirArchivos = {
  action: string;
  method: "POST";
  enctype: "multipart/form-data";
  params: { title?: string; text?: string; files: { name: string; accept: string[] }[] };
};
const compartir: CompartirArchivos = {
  action: RUTA_COMPARTIR,
  method: "POST",
  enctype: "multipart/form-data",
  params: { title: "titulo", text: "texto", files: [{ name: CAMPO_ARCHIVOS, accept: [...TIPOS_ACEPTADOS, ".pdf"] }] },
};

/** PWA instalable (§10). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Welding Pilar",
    short_name: "Welding Pilar",
    description: "Tubos, remitos y cobranzas de Welding Pilar.",
    lang: "es-AR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: "#0F3D66",
    background_color: "#F2EDE3",
    icons: [
      { src: "/marca/icon-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/marca/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/marca/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/marca/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
    share_target: compartir as unknown as MetadataRoute.Manifest["share_target"],
  };
}
