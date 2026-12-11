/**
 * Código de barras Code 128 (§9.10 "Imprimir etiqueta nueva"), sin dependencias.
 * Usa el juego C si el texto es solo números y de largo par; si no, el juego B.
 */

// Anchos de barra y espacio de cada símbolo (0–105) y el de parada.
const PATRONES = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232",
] as const;
const PARADA = "2331112";
const INICIO_B = 104;
const INICIO_C = 105;

export { PATRONES as PATRONES_CODE128 };

/** Valores de los símbolos, con inicio y dígito verificador (sin la parada). */
export function simbolosCode128(texto: string): number[] {
  if (!texto) throw new Error("Texto vacío");
  let valores: number[];
  if (/^\d+$/.test(texto) && texto.length % 2 === 0) {
    valores = [INICIO_C];
    for (let i = 0; i < texto.length; i += 2) valores.push(Number(texto.slice(i, i + 2)));
  } else {
    valores = [INICIO_B];
    for (const ch of texto) {
      const c = ch.charCodeAt(0);
      if (c < 32 || c > 126) throw new Error(`Carácter no válido para Code 128: ${ch}`);
      valores.push(c - 32);
    }
  }
  const suma = valores.reduce((acc, v, i) => acc + v * (i === 0 ? 1 : i), 0);
  valores.push(suma % 103);
  return valores;
}

/**
 * Módulos del código: `true` = barra, `false` = espacio. Incluye la zona en blanco de 10 módulos
 * a cada lado.
 */
export function modulosCode128(texto: string): boolean[] {
  const anchos = simbolosCode128(texto).map((v) => PATRONES[v]!).join("") + PARADA;
  const modulos: boolean[] = Array<boolean>(10).fill(false);
  [...anchos].forEach((a, i) => {
    for (let k = 0; k < Number(a); k++) modulos.push(i % 2 === 0);
  });
  modulos.push(...Array<boolean>(10).fill(false));
  return modulos;
}
