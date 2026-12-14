import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { modulosCode128 } from "@/lib/code128";

/**
 * Video de cámara falso para Chrome (--use-file-for-fake-video-capture): un archivo Y4M con una etiqueta
 * Code 128 impresa sobre una mesa gris, como la vería el celu (QA 14/12). `girada`: la etiqueta de costado.
 */
export function videoEtiqueta(texto: string, girada = false): string {
  const W = 1280;
  const H = 720;
  const modulos = modulosCode128(texto);
  const ancho = 3; // px por módulo
  const largo = modulos.length * ancho; // a lo largo del código
  const alto = 160; // largo de las barras
  const y = new Uint8Array(W * H).fill(150); // mesa gris
  // Etiqueta blanca con el código, centrada.
  const [ew, eh] = girada ? [alto + 60, largo + 40] : [largo + 40, alto + 60];
  const x0 = Math.round((W - ew) / 2);
  const y0 = Math.round((H - eh) / 2);
  for (let fy = 0; fy < eh; fy++) for (let fx = 0; fx < ew; fx++) y[(y0 + fy) * W + x0 + fx] = 235;
  modulos.forEach((barra, i) => {
    if (!barra) return;
    for (let k = 0; k < ancho; k++) {
      for (let b = 0; b < alto; b++) {
        const px = girada ? x0 + 30 + b : x0 + 20 + i * ancho + k;
        const py = girada ? y0 + 20 + i * ancho + k : y0 + 30 + b;
        y[py * W + px] = 20;
      }
    }
  });
  const croma = new Uint8Array((W / 2) * (H / 2)).fill(128);
  const cuadro = Buffer.concat([Buffer.from("FRAME\n"), Buffer.from(y), Buffer.from(croma), Buffer.from(croma)]);
  const archivo = Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F15:1 Ip A1:1 C420jpeg\n`), cuadro, cuadro]);
  const carpeta = join(process.cwd(), "test-results", "videos-camara");
  mkdirSync(carpeta, { recursive: true });
  const ruta = join(carpeta, `${texto}${girada ? "-girada" : ""}.y4m`);
  writeFileSync(ruta, archivo);
  return ruta;
}
