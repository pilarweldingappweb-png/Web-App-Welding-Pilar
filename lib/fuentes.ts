import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next } from "next/font/google";

/**
 * §5.2: Atkinson Hyperlegible Next para toda la interfaz; Mono solo para códigos y remitos.
 * Una sola instancia para el layout y para global-error: si cada uno crea la suya, Next arma dos CSS
 * de fuentes y precarga en todas las pantallas el de global-error sin usarlo (aviso en la consola).
 */
export const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin", "latin-ext"],
  weight: "variable",
  display: "swap",
  // Next no tiene medidas de fallback para esta fuente: se usa la del sistema tal cual.
  adjustFontFallback: false,
});

export const atkinsonMono = Atkinson_Hyperlegible_Mono({
  variable: "--font-atkinson-mono",
  subsets: ["latin"],
  weight: "variable",
  display: "swap",
  adjustFontFallback: false,
});
