import type { Metadata, Viewport } from "next";
import { SerwistProvider } from "@serwist/turbopack/react";
import { ToastProvider } from "@/components/ui/Toast";
import { SCRIPT_LETRA } from "@/components/layout/LetraGrande";
import { VigiaErrores } from "@/components/layout/VigiaErrores";
import { atkinson, atkinsonMono } from "@/lib/fuentes";
import "./globals.css";

export const metadata: Metadata = {
  applicationName: "Welding Pilar",
  title: { default: "Welding Pilar", template: "%s · Welding Pilar" },
  description: "Tubos, remitos y cobranzas de Welding Pilar.",
  icons: {
    icon: [{ url: "/marca/isotipo-welding-pilar.png", type: "image/png" }],
    apple: [{ url: "/marca/icon-192.png", sizes: "192x192" }],
  },
  appleWebApp: { capable: true, title: "Welding Pilar", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0F3D66",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-AR"
      dir="ltr"
      className={`${atkinson.variable} ${atkinsonMono.variable} antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_LETRA }} />
      </head>
      <body>
        <SerwistProvider
          swUrl="/serwist/sw.js"
          disable={process.env.NODE_ENV === "development"}
          cacheOnNavigation={false}
          // Sin recargar al volver la señal: borraría lo cargado (firma incluida). Se reintenta con el botón (§11).
          reloadOnOnline={false}
        >
          <ToastProvider>
            <VigiaErrores />
            {children}
          </ToastProvider>
        </SerwistProvider>
      </body>
    </html>
  );
}
