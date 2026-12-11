import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next } from "next/font/google";
import { SerwistProvider } from "@serwist/turbopack/react";
import { ToastProvider } from "@/components/ui/Toast";
import { SCRIPT_LETRA } from "@/components/layout/LetraGrande";
import "./globals.css";

// §5.2: Atkinson Hyperlegible Next para toda la interfaz; Mono solo para códigos y remitos.
const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin", "latin-ext"],
  weight: "variable",
  display: "swap",
  // Next no tiene medidas de fallback para esta fuente: se usa la del sistema tal cual.
  adjustFontFallback: false,
});

const atkinsonMono = Atkinson_Hyperlegible_Mono({
  variable: "--font-atkinson-mono",
  subsets: ["latin"],
  weight: "variable",
  display: "swap",
  adjustFontFallback: false,
});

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
          <ToastProvider>{children}</ToastProvider>
        </SerwistProvider>
      </body>
    </html>
  );
}
