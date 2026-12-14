import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { modulosCode128 } from "@/lib/code128";

/**
 * Video de cámara falso para Chrome (--use-file-for-fake-video-capture): un archivo Y4M con una etiqueta
 * Code 128 impresa sobre una mesa gris, como la vería el celu (QA 14/12). `girada`: la etiqueta de costado.
 * Ver también `videoEtiquetaCurvada`.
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

/**
 * Como la etiqueta pegada en el hombro del tubo (foto de la QA, 14/12): inclinada `angulo` grados, con el
 * renglón en arco y las barras de los costados más juntas (superficie curva), barras bajas (14 módulos) y
 * algo desenfocada. `modulo`: píxeles por barra fina (3 ≈ el celu a un palmo).
 */
export function videoEtiquetaCurvada(texto: string, angulo: number, arco: number, modulo = 3): string {
  // Vertical, como filma un celu.
  const W = 720;
  const H = 1280;
  const m = modulosCode128(texto);
  const largo = m.length * modulo;
  const alto = Math.round(modulo * 14);
  const a = (angulo * Math.PI) / 180;
  const base = new Float32Array(W * H);
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const dx = px - W / 2;
      const dy = py - H / 2;
      const u = dx * Math.cos(a) + dy * Math.sin(a);
      let v = -dx * Math.sin(a) + dy * Math.cos(a);
      const t = u / (largo / 2);
      v -= arco * t * t * alto;
      const uPapel = (Math.asin(Math.max(-0.999, Math.min(0.999, t * 0.8))) / Math.asin(0.8)) * (largo / 2);
      let valor = 150;
      if (Math.abs(u) < largo / 2 + 25 && Math.abs(v) < alto / 2 + 25) valor = 235;
      if (Math.abs(uPapel) < largo / 2 && Math.abs(v) < alto / 2 && m[Math.floor((uPapel + largo / 2) / modulo)]) valor = 25;
      base[py * W + px] = valor;
    }
  }
  // Desenfoque leve (promedio 3 × 3).
  const y = new Uint8Array(W * H);
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      let suma = 0;
      let n = 0;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const qx = px + ox;
          const qy = py + oy;
          if (qx >= 0 && qx < W && qy >= 0 && qy < H) {
            suma += base[qy * W + qx]!;
            n++;
          }
        }
      }
      y[py * W + px] = Math.round(suma / n);
    }
  }
  return guardarY4m(`${texto}-curvada${angulo}`, W, H, y);
}

function guardarY4m(nombre: string, W: number, H: number, y: Uint8Array): string {
  const croma = new Uint8Array((W / 2) * (H / 2)).fill(128);
  const cuadro = Buffer.concat([Buffer.from("FRAME\n"), Buffer.from(y), Buffer.from(croma), Buffer.from(croma)]);
  const archivo = Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F15:1 Ip A1:1 C420jpeg\n`), cuadro, cuadro]);
  const carpeta = join(process.cwd(), "test-results", "videos-camara");
  mkdirSync(carpeta, { recursive: true });
  const ruta = join(carpeta, `${nombre}.y4m`);
  writeFileSync(ruta, archivo);
  return ruta;
}
