import { Atkinson_Hyperlegible_Mono, Inter } from "next/font/google";

/**
 * Rediseño 15/12 (pedido de Ivana, cambia §5.2): Inter para toda la interfaz, como las apps de referencia
 * (Jobber, Onfleet, Mercado Pago). Los códigos y remitos siguen en Atkinson Hyperlegible Mono: distingue 0 de O.
 * Una sola instancia para el layout y para global-error (si no, Next arma dos CSS de fuentes).
 */
export const fuenteUi = Inter({
  variable: "--font-ui",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

export const fuenteMono = Atkinson_Hyperlegible_Mono({
  variable: "--font-mono-ui",
  subsets: ["latin"],
  weight: "variable",
  display: "swap",
  adjustFontFallback: false,
});
