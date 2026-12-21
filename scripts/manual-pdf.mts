/**
 * Arma los manuales en PDF: el del dueño (docs/manual/pdf/manual.html) y el del empleado (manual-empleado.html).
 *   npx tsx scripts/manual-pdf.mts
 * Las capturas salen de tests/prod/manual.spec.ts (docs/manual/pdf/capturas).
 * Página angosta (110 × 196 mm): se lee bien en el celu y en la compu.
 */
import { chromium } from "@playwright/test";
import { statSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const MANUALES = [
  ["manual.html", "Manual-Welding-Pilar.pdf", "Manual de la app"],
  ["manual-empleado.html", "Manual-del-empleado-Welding-Pilar.pdf", "Manual del empleado"],
] as const;

const navegador = await chromium.launch();
let error = false;
for (const [html, pdf, titulo] of MANUALES) {
  const pagina = await navegador.newPage();
  await pagina.goto(pathToFileURL(resolve("docs/manual/pdf", html)).href, { waitUntil: "networkidle" });
  await pagina.evaluate(() => document.fonts.ready);
  // Ninguna captura puede faltar.
  const rotas = await pagina.evaluate(() =>
    [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.getAttribute("src")),
  );
  if (rotas.length) {
    console.error(`${html}: faltan capturas: ${rotas.join(", ")}`);
    error = true;
    continue;
  }
  const salida = resolve("docs/manual", pdf);
  await pagina.pdf({
    path: salida,
    preferCSSPageSize: true,
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: "<span></span>",
    footerTemplate: `<div style="width:100%;text-align:center;font-size:8px;color:#777;font-family:Arial">Welding Pilar · ${titulo} · <span class="pageNumber"></span> de <span class="totalPages"></span></div>`,
  });
  console.log(`${pdf} · ${(statSync(salida).size / 1024 / 1024).toFixed(1)} MB`);
}
await navegador.close();
if (error) process.exit(1);
