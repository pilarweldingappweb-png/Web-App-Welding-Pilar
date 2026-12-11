import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import { PATRONES_CODE128, modulosCode128, simbolosCode128 } from "@/lib/code128";

/** Dibuja los módulos como imagen en escala de grises y la lee con zxing (el mismo lector de la app). */
async function leer(texto: string): Promise<string | undefined> {
  const modulos = modulosCode128(texto);
  const escala = 3;
  const ancho = modulos.length * escala;
  const alto = 60;
  const datos = new Uint8ClampedArray(ancho * alto * 4);
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const v = modulos[Math.floor(x / escala)] ? 0 : 255;
      const i = (y * ancho + x) * 4;
      datos[i] = datos[i + 1] = datos[i + 2] = v;
      datos[i + 3] = 255;
    }
  }
  const resultados = await readBarcodes({ data: datos, width: ancho, height: alto, colorSpace: "srgb" } as ImageData, {
    formats: ["Code128"],
    tryHarder: true,
  });
  return resultados[0]?.text;
}

describe("Code 128 (etiqueta nueva)", () => {
  it("cada símbolo ocupa 11 módulos", () => {
    expect(PATRONES_CODE128).toHaveLength(106);
    for (const p of PATRONES_CODE128) expect([...p].reduce((a, b) => a + Number(b), 0)).toBe(11);
  });

  it("dígito verificador del ejemplo conocido", () => {
    // "PJJ123C" en juego B: (104 + 48·1 + 42·2 + 42·3 + 17·4 + 18·5 + 19·6 + 35·7) mód 103 = 55.
    expect(simbolosCode128("PJJ123C").at(-1)).toBe(55);
  });

  it("zxing lee lo que se dibuja", async () => {
    prepareZXingModule({
      overrides: { wasmBinary: readFileSync("public/zxing/zxing_reader.wasm").buffer as ArrayBuffer },
      fireImmediately: true,
    });
    expect(await leer("P1130291WP")).toBe("P1130291WP");
    expect(await leer("1130291")).toBe("1130291");
    expect(await leer("11302918")).toBe("11302918");
  });
});
