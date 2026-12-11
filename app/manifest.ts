import type { MetadataRoute } from "next";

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
  };
}
