/**
 * Hojas de contacto de la revisión de entrega: junta las capturas de docs/qa/ en grillas
 * (docs/qa/hojas/<grupo>-<n>.png) para mirarlas de a varias. `pnpm qa:hojas` después de `pnpm qa:recorrido`.
 */
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const CARPETA = process.argv[2] ?? "docs/qa";
const SALIDA = `${CARPETA}/hojas`;
mkdirSync(SALIDA, { recursive: true });

const archivos = readdirSync(CARPETA).filter((f) => f.endsWith(".png")).sort();
const grupos = new Map();
for (const f of archivos) {
  const [rol, tam] = f.split("-");
  const clave = `${rol}-${tam}`;
  if (!grupos.has(clave)) grupos.set(clave, []);
  grupos.get(clave).push(f);
}

const navegador = await chromium.launch();
const pagina = await navegador.newPage({ viewport: { width: 1800, height: 1000 } });
for (const [clave, lista] of grupos) {
  const compu = /-(1440|1280|1024)$/.test(clave);
  const porHoja = compu ? 6 : 8;
  const ancho = compu ? 580 : 420;
  const altoMax = compu ? 900 : 1400;
  for (let i = 0; i < lista.length; i += porHoja) {
    const tanda = lista.slice(i, i + porHoja);
    const celdas = tanda
      .map((f) => {
        const b64 = readFileSync(`${CARPETA}/${f}`).toString("base64");
        return `<figure><div class="v"><img src="data:image/png;base64,${b64}"></div><figcaption>${f.replace(".png", "")}</figcaption></figure>`;
      })
      .join("");
    await pagina.setContent(`<!doctype html><style>
      body{margin:0;padding:12px;background:#333;font:14px system-ui;color:#fff;display:flex;flex-wrap:wrap;gap:12px;width:${compu ? 1800 : 1780}px}
      figure{margin:0;width:${ancho}px}.v{max-height:${altoMax}px;overflow:hidden;background:#fff;outline:1px solid #888}
      img{width:100%;display:block}figcaption{padding:4px 0;word-break:break-all}</style>${celdas}`);
    await pagina.waitForTimeout(200);
    await pagina.screenshot({ path: `${SALIDA}/${clave}-${String(i / porHoja + 1).padStart(2, "0")}.png`, fullPage: true });
  }
}
await navegador.close();
console.log(`Listo: ${archivos.length} capturas en ${[...grupos.keys()].length} grupos → ${SALIDA}`);
