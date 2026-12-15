import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next } from "next/font/google";

/**
 * §5.2: Atkinson Hyperlegible Next para toda la interfaz; Mono solo para códigos y remitos.
 * ("Taller claro", dic-2026: se vuelve a Atkinson después de la prueba con Inter del 15/12.)
 * Una sola instancia para el layout y para global-error: si cada uno crea la suya, Next arma dos CSS
 * de fuentes y precarga en todas las pantallas el de global-error sin usarlo (aviso en la consola).
 */
export const fuenteUi = Atkinson_Hyperlegible_Next({
  variable: "--font-ui",
  subsets: ["latin", "latin-ext"],
  weight: "variable",
  display: "swap",
  // Next no tiene medidas de fallback para esta fuente: se usa la del sistema tal cual.
  adjustFontFallback: false,
});

export const fuenteMono = Atkinson_Hyperlegible_Mono({
  variable: "--font-mono-ui",
  subsets: ["latin"],
  weight: "variable",
  display: "swap",
  adjustFontFallback: false,
});
