import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, type Browser, type BrowserContext, type Frame, type FrameLocator, type Locator, type Page } from "@playwright/test";
import { modulosCode128 } from "../../lib/code128";
import { CLAVE, EN_CLIENTE_1, SESION, cliente, codigo, db, expect, numero, test, tubo, type Rol } from "./ayuda";

/**
 * Videos de cómo se usa la app (docs/manual/videos), para mandar por WhatsApp junto con los manuales en PDF.
 * Graba la app real con los datos QA-TEST (se borran al final) adentro de un marco con el texto que explica cada
 * paso. Los nombres QA-TEST se ven como nombres de ejemplo. Necesita ffmpeg en el PATH.
 *   BASE_URL=http://localhost:3100 QA_NUMERADOR_SCRIPT=… npx playwright test -c playwright.prod.config.ts --project=video
 * Solo algunos videos: SOLO_VIDEO=03,E1 (los números).
 */
const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const SALIDA = "docs/manual/videos";
const TMP = ".qa-prod/video";
mkdirSync(SALIDA, { recursive: true });
mkdirSync(TMP, { recursive: true });

const NOMBRES: [string, string][] = [
  ["QA-TEST Cliente 5 Metalúrgica y Tornería Hermanos Fernández con nombre larguísimo S\\.R\\.L\\.", "Tornería Hermanos Fernández S.R.L."],
  ["QA-TEST Cliente 3 sin ubicación", "Herrería San José"],
  ["QA-TEST Cliente 1", "Metalúrgica Del Viso"],
  ["QA-TEST Cliente 2", "Talleres Pilar"],
  ["QA-TEST Cliente 4", "Soldaduras Ruta 8"],
  ["QA-TEST Recargas del Norte", "Recargas del Norte"],
  ["QA-TEST Empleado", "César"],
  ["(Hola|Buen día|Buenas tardes|Buenas noches), QA-TEST", "$1, César"],
  ["^QE$", "CE"],
  ["^QA-TEST$", "César"],
  ["¿No sos QA-TEST\\?", "¿No sos César?"],
  ["Rubén Prueba", "Rubén"],
  
  ["empleado-prueba", "martin"],
  ["qa-test-empleado", "cesar"],
  ["QA-TEST\\s*", ""],
];

/** Corre en cada página (también adentro del marco): cambia los nombres QA-TEST en cuanto aparecen. */
const CAMBIAR_NOMBRES = `(() => {
  const reglas = ${JSON.stringify(NOMBRES)}.map(([s, t]) => [new RegExp(s, "g"), t]);
  const ojo = /QA-TEST|qa-test|Prueba|prueba|^QE$/;
  const ocultar = (n) => {
    // Usuarios de prueba: no se muestran en la lista de usuarios (el dueño real ya está).
    if (!location.pathname.startsWith("/configuracion/usuarios") || !/^(Rubén Prueba|César Prueba)$/.test((n.nodeValue || "").trim())) return;
    // La fila es el ancestro más alto que tiene un solo usuario adentro.
    const cuenta = (e) => (e.textContent.match(/(Dueño|Empleado) ·/g) || []).length;
    let fila = n.parentElement;
    while (fila && fila.parentElement && cuenta(fila.parentElement) < 2) fila = fila.parentElement;
    if (fila && cuenta(fila) === 1) fila.style.display = "none";
  };
  const cambiar = (n) => { ocultar(n); const t = n.nodeValue; if (t && ojo.test(t)) { const nuevo = reglas.reduce((a, [r, x]) => a.replace(r, x), t); if (nuevo !== t) n.nodeValue = nuevo; } };
  const todo = (raiz) => { const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) cambiar(n); };
  const arrancar = () => {
    todo(document.body);
    new MutationObserver((ms) => { for (const m of ms) { if (m.type === "characterData") cambiar(m.target); for (const n of m.addedNodes) n.nodeType === 3 ? cambiar(n) : n.nodeType === 1 && todo(n); } })
      .observe(document.body, { subtree: true, childList: true, characterData: true });
  };
  if (document.body) arrancar(); else document.addEventListener("DOMContentLoaded", arrancar);
  setInterval(() => {
    if (!document.body) return;
    // Campos con nombres QA-TEST (Editar cliente): solo se cambia lo que se ve, nunca el campo que se está escribiendo.
    for (const i of document.querySelectorAll("input, textarea")) if (i !== document.activeElement && ojo.test(i.value)) i.value = reglas.reduce((a, [r, x]) => a.replace(r, x), i.value);
  }, 150);
})();`;

/** Cámara de mentira: 2,5 s sin nada y después la etiqueta del tubo; sin código, solo el fondo. */
async function camaraCon(cod: string): Promise<string> {
  const y4m = resolve(`${TMP}/camara-${cod || "vacia"}.y4m`);
  if (existsSync(y4m)) return y4m;
  const fondo = "background:radial-gradient(circle at 50% 40%,#7c8a93,#3d474d)";
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 640, height: 480 } });
  await p.setContent(`<body style="margin:0;width:640px;height:480px;${fondo}"></body>`);
  await p.screenshot({ path: `${TMP}/vacio.png` });
  if (!cod) {
    await b.close();
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-loop", "1", "-t", "3", "-i", `${TMP}/vacio.png`, "-r", "15", "-pix_fmt", "yuv420p", y4m]);
    return y4m;
  }
  const m = modulosCode128(cod);
  const barras = m.map((x, i) => (x ? `<rect x="${i * 3}" y="0" width="3" height="120" fill="#111"/>` : "")).join("");
  await p.setContent(`<body style="margin:0;width:640px;height:480px;display:flex;align-items:center;justify-content:center;${fondo}">
    <div style="background:#f4f1ea;padding:18px 26px 10px;border-radius:8px;box-shadow:0 6px 20px #0006;text-align:center;font:600 22px monospace">
    <svg xmlns="http://www.w3.org/2000/svg" width="${m.length * 3}" height="120">${barras}</svg><div>${cod}</div></div></body>`);
  await p.screenshot({ path: `${TMP}/etiqueta-${cod}.png` });
  await b.close();
  // Después de leerla, la etiqueta sale de cuadro un buen rato: si no, la app la vuelve a leer (Chrome repite el archivo).
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-loop", "1", "-t", "2.5", "-i", `${TMP}/vacio.png`, "-loop", "1", "-t", "3", "-i", `${TMP}/etiqueta-${cod}.png`,
    "-loop", "1", "-t", "40", "-i", `${TMP}/vacio.png`, "-filter_complex", "[0][1][2]concat=n=3:v=1[v]", "-map", "[v]", "-r", "10", "-pix_fmt", "yuv420p", y4m]);
  return y4m;
}

type Formato = "celu" | "compu";
const MEDIDA: Record<Formato, { width: number; height: number }> = { celu: { width: 720, height: 1280 }, compu: { width: 1280, height: 800 } };

function marco(formato: Formato, numeroVideo: string, titulo: string, ruta: string, cortina: string): string {
  const celu = formato === "celu";
  const app = celu
    ? `left:126px;top:246px;width:390px;height:844px;transform:scale(1.2);border-radius:22px;box-shadow:0 0 0 6px #0b2c4a,0 10px 40px #0008`
    : `left:64px;top:76px;width:1440px;height:900px;transform:scale(0.8);border-radius:10px;box-shadow:0 0 0 4px #0b2c4a`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  @import url("https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:wght@400;700;800&display=swap");
  body{margin:0;background:#0f3d66;overflow:hidden;font-family:"Atkinson Hyperlegible Next",Arial,sans-serif;color:#fff}
  #cab{position:absolute;left:0;right:0;top:0;${celu ? "height:236px;padding:26px 36px 0" : "height:76px;padding:0 64px;display:flex;align-items:center;gap:22px"};box-sizing:border-box}
  #nro{color:#ffb38f;font-weight:800;font-size:${celu ? 25 : 20}px;letter-spacing:.02em;${celu ? "margin-bottom:12px" : "white-space:nowrap"}}
  #txt{font-weight:800;font-size:${celu ? 38 : 27}px;line-height:1.22;transition:opacity .35s}
  #app{position:absolute;${app};transform-origin:0 0;border:0;background:#f4f1ea}
  #toque{position:absolute;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;border:5px solid #ff6a2c;background:#ff6a2c44;box-sizing:border-box;opacity:0;pointer-events:none;z-index:9;transition:opacity .2s,transform .35s;transform:scale(1.6)}
  #toque.ve{opacity:1;transform:scale(1)}
  #cortina{position:absolute;inset:0;background:#0f3d66;z-index:10;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 60px;transition:opacity .6s}
  #cortina.fuera{opacity:0;pointer-events:none}
  #cortina img{width:${celu ? 420 : 380}px;background:#fff;border-radius:16px;padding:18px 24px;margin-bottom:46px}
  #cortina .n{color:#ffb38f;font-weight:800;font-size:${celu ? 34 : 28}px;margin-bottom:14px}
  #cortina .t{font-weight:800;font-size:${celu ? 56 : 50}px;line-height:1.15}
  #cortina .s{font-size:${celu ? 30 : 26}px;margin-top:26px;opacity:.85;line-height:1.3}
  </style></head><body>
  <div id="cab"><div id="nro">Video ${numeroVideo} · ${titulo}</div><div id="txt"></div></div>
  <iframe id="app" src="${BASE}${ruta}"></iframe><div id="toque"></div>
  <div id="cortina">${cortina}</div></body></html>`;
}

const tapa = (n: string, titulo: string, sub: string) =>
  `<img src="${BASE}/marca/logo-welding-pilar-fondo-claro.png"><div class="n">Video ${n}</div><div class="t">${titulo}</div><div class="s">${sub}</div>`;

class Video {
  private browser!: Browser;
  private ctx!: BrowserContext;
  p!: Page;
  f!: FrameLocator;
  private partes: string[] = [];
  private nParte = 0;

  constructor(
    readonly numero: string,
    readonly titulo: string,
    readonly archivo: string,
    readonly rol: Rol,
    readonly formato: Formato = "celu",
  ) {}

  /** Abre una parte del video (una sesión del navegador). La primera muestra la tapa. */
  async parte(ruta: string, o: { camara?: string; sinSesion?: boolean; bloqueada?: boolean; cortina?: string } = {}) {
    if (this.ctx) await this.cerrarParte();
    const args = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--lang=es-AR"];
    // Sin tubo para leer, la cámara muestra un fondo liso (la de prueba de Chrome es un dibujo verde).
    args.push(`--use-file-for-fake-video-capture=${await camaraCon(o.camara ?? "")}`);
    this.browser = await chromium.launch({ args });
    const medida = MEDIDA[this.formato];
    this.ctx = await this.browser.newContext({
      storageState: o.sinSesion ? { cookies: [], origins: [] } : o.bloqueada ? SESION[this.rol] : await this.desbloqueada(),
      viewport: medida,
      recordVideo: { dir: `${TMP}/partes`, size: medida },
      locale: "es-AR",
      timezoneId: "America/Argentina/Buenos_Aires",
      permissions: ["camera", "geolocation"],
      geolocation: EN_CLIENTE_1,
    });
    if (o.bloqueada) await this.ctx.clearCookies({ name: "wp-desbloqueo" });
    // La app pide la clave si esta pestaña "se acaba de abrir" (marca en sessionStorage): se pone la marca.
    else if (!o.sinSesion) await this.ctx.addInitScript(() => {
      sessionStorage.setItem("wp-abierta", "1");
      localStorage.setItem("wp-ultima-actividad", String(Date.now()));
    });
    await this.ctx.addInitScript(CAMBIAR_NOMBRES);
    const cortina = o.cortina ?? (this.nParte === 0 ? tapa(this.numero, this.titulo, this.rol === "empleado" ? "Para el empleado" : "Welding Pilar · cómo se usa") : "");
    await this.ctx.route(`${BASE}/__video`, (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body: marco(this.formato, this.numero, this.titulo, ruta, cortina) }));
    this.p = await this.ctx.newPage();
    this.p.setDefaultTimeout(20_000);
    await this.p.goto(`${BASE}/__video`);
    this.f = this.p.frameLocator("#app");
    await this.listo();
    await this.p.waitForTimeout(cortina ? 3200 : 600);
    await this.p.evaluate(() => document.getElementById("cortina")!.classList.add("fuera"));
    await this.p.waitForTimeout(700);
    this.nParte++;
    await this.pasarClave();
  }

  /** Sesión con la clave ya puesta (sin grabar), para que el video no empiece siempre con la clave. */
  private async desbloqueada() {
    const ctx = await this.browser.newContext({ storageState: SESION[this.rol], viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/`);
    if (new URL(p.url()).pathname.startsWith("/clave")) {
      for (const d of CLAVE[this.rol]) await p.getByRole("button", { name: d, exact: true }).click();
      await p.getByRole("button", { name: "Entrar", exact: true }).click();
      await p.waitForURL((u) => !u.pathname.startsWith("/clave"), { timeout: 20_000 });
    }
    const estado = await ctx.storageState();
    await ctx.close();
    return estado;
  }

  private async cerrarParte() {
    const v = this.p.video();
    await this.ctx.close();
    await this.browser.close();
    if (v) this.partes.push(await v.path());
  }

  get marco(): Frame {
    return this.p.frames().find((x) => x.parentFrame() === this.p.mainFrame())!;
  }

  /** Espera que la pantalla del marco termine de cargar. */
  async listo() {
    await this.p.waitForTimeout(400);
    await this.marco.waitForLoadState("load").catch(() => undefined);
    await this.marco.waitForLoadState("networkidle", { timeout: 8_000 }).catch(() => undefined);
    await this.marco.waitForFunction(() => !document.querySelector(".animate-skeleton"), undefined, { timeout: 25_000 }).catch(() => undefined);
  }

  async pasarClave() {
    if (!new URL(this.marco.url()).pathname.startsWith("/clave")) return;
    await this.decir("Abrís la app y ponés tu clave de 4 números.", 1500);
    for (const d of CLAVE[this.rol]) {
      await this.tocar(this.f.getByRole("button", { name: d, exact: true }), { rapido: true });
    }
    await this.tocar(this.f.getByRole("button", { name: "Entrar", exact: true }));
    await this.marco.waitForURL((u) => !u.pathname.startsWith("/clave"), { timeout: 20_000 });
    await this.listo();
  }

  /** Cambia el texto de arriba y deja tiempo para leerlo. */
  async decir(texto: string, ms?: number) {
    await this.p.evaluate((t) => {
      const el = document.getElementById("txt")!;
      el.style.opacity = "0";
      setTimeout(() => {
        el.innerHTML = t;
        el.style.opacity = "1";
      }, 350);
    }, texto);
    const palabras = texto.replace(/<[^>]+>/g, "").split(/\s+/).length;
    await this.p.waitForTimeout(ms ?? Math.max(2600, 500 + palabras * 330));
  }

  /** Muestra el círculo del dedo sobre el elemento y lo toca. */
  async tocar(loc: Locator, o: { sinTocar?: boolean; rapido?: boolean } = {}) {
    const el = loc.first();
    await el.waitFor({ state: "visible" });
    await el.scrollIntoViewIfNeeded();
    await this.p.waitForTimeout(o.rapido ? 80 : 350);
    const caja = await el.boundingBox();
    if (caja) {
      await this.p.evaluate(([x, y]) => {
        const t = document.getElementById("toque")!;
        t.style.left = `${x}px`;
        t.style.top = `${y}px`;
        t.classList.add("ve");
      }, [caja.x + caja.width / 2, caja.y + caja.height / 2]);
    }
    await this.p.waitForTimeout(o.rapido ? 260 : 650);
    if (!o.sinTocar) await el.click();
    await this.p.waitForTimeout(o.rapido ? 120 : 350);
    await this.p.evaluate(() => document.getElementById("toque")!.classList.remove("ve"));
    if (!o.sinTocar && !o.rapido) await this.listo();
  }

  /** Escribe como una persona. */
  async escribir(loc: Locator, texto: string) {
    await this.tocar(loc);
    await loc.first().pressSequentially(texto, { delay: 70 });
    await this.p.waitForTimeout(400);
  }

  /** Escribe en el teclado de números grande de la app (el que aparece al escribir el número grabado). */
  async teclado(numeroTubo: string) {
    const hoja = this.f.getByRole("dialog", { name: "Escribí el número grabado" });
    if (!(await hoja.isVisible())) await this.tocar(this.f.getByRole("button", { name: /escribir el número grabado/i }));
    for (const d of numeroTubo) await this.tocar(hoja.getByRole("button", { name: d, exact: true }), { rapido: true });
    await this.tocar(hoja.getByRole("button", { name: "Buscar tubo" }));
  }

  async firmar(nombre: string) {
    const lienzo = this.f.locator("canvas").first();
    await lienzo.scrollIntoViewIfNeeded();
    const caja = await lienzo.boundingBox();
    if (!caja) throw new Error("sin lienzo");
    const m = this.p.mouse;
    const s = caja.width / 300;
    await m.move(caja.x + 30 * s, caja.y + 70 * s);
    await m.down();
    for (const [x, y] of [[60, 30], [85, 95], [115, 35], [140, 90], [175, 45], [200, 80], [245, 55], [270, 70]] as const) await m.move(caja.x + x * s, caja.y + y * s, { steps: 9 });
    await m.up();
    await this.p.waitForTimeout(500);
    await this.escribir(this.f.getByLabel("Nombre de quien recibe"), nombre);
  }

  async ir(ruta: string) {
    await this.p.evaluate((u) => ((document.getElementById("app") as HTMLIFrameElement).src = u), `${BASE}${ruta}`);
    await this.p.waitForTimeout(500);
    await this.listo();
    await this.pasarClave();
  }

  /** Baja la pantalla de a poco. */
  async bajar(px: number) {
    await this.marco.evaluate((y) => window.scrollBy({ top: y, behavior: "smooth" }), px);
    await this.p.waitForTimeout(1300);
  }

  async arriba() {
    await this.marco.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
    await this.p.waitForTimeout(900);
  }

  async espera(ms: number) {
    await this.p.waitForTimeout(ms);
  }

  /** Cierra con una tarjeta final y arma el mp4. */
  async fin(texto: string) {
    await this.p.evaluate((t) => {
      const c = document.getElementById("cortina")!;
      c.innerHTML = t;
      c.classList.remove("fuera");
    }, `<div class="t" style="font-size:${this.formato === "celu" ? 50 : 44}px">Listo</div><div class="s">${texto}</div>`);
    await this.p.waitForTimeout(3500);
    await this.cerrarParte();
    const entradas = this.partes.flatMap((x) => ["-ss", "0.35", "-i", x]);
    const filtro = `${this.partes.map((_, i) => `[${i}:v]fps=25,setsar=1[v${i}]`).join(";")};${this.partes.map((_, i) => `[v${i}]`).join("")}concat=n=${this.partes.length}:v=1[v]`;
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...entradas, "-filter_complex", filtro, "-map", "[v]", "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${SALIDA}/${this.archivo}.mp4`]);
    for (const x of this.partes) rmSync(x, { force: true });
  }
}

const hechos: string[] = [];
const fallas: string[] = [];
const SOLO = process.env.SOLO_VIDEO?.split(",");

async function grabar(v: Video, guion: (v: Video) => Promise<void>) {
  if (SOLO && !SOLO.includes(v.numero)) return;
  try {
    await guion(v);
    hechos.push(v.archivo);
  } catch (e) {
    fallas.push(`${v.archivo}: ${(e as Error).message.split("\n").slice(0, 3).join(" | ").slice(0, 400)}`);
    try {
      fallas.push(`  en ${v.marco.url()}`);
      await v.p.evaluate(() => document.getElementById("cortina")!.classList.add("fuera"));
      await v.p.screenshot({ path: `${TMP}/falla-${v.numero}.png` });
    } catch {
      // ya cerrado
    }
  }
}

test.describe.configure({ mode: "serial" });
test.afterAll(() => writeFileSync(`${TMP}/resultado.txt`, `hechos:\n${hechos.join("\n")}\n\nfallas:\n${fallas.join("\n")}\n`));

const N = (txt: string) => `<span style='color:#ffb38f'>${txt}</span>`;

test("videos · empleado", async () => {
  test.setTimeout(60 * 60_000);

  await grabar(new Video("E1", "Empleado: entrar y cargar el camión", "E1-Empleado-entrar-y-cargar-el-camion", "empleado"), async (v) => {
    await v.parte("/login", { sinSesion: true });
    await v.decir("Entrás con el <u>usuario</u> y la <u>contraseña</u> que te dio el dueño. No hace falta mail.");
    await v.escribir(v.f.getByLabel("Mail o usuario"), "cesar");
    await v.escribir(v.f.getByLabel("Contraseña"), "contraseña");
    await v.tocar(v.f.getByRole("button", { name: "Entrar", exact: true }), { sinTocar: true });
    await v.decir("La primera vez elegís una clave de 4 números. Desde ahí, entrás solo con esa clave.", 3600);
    await v.parte("/", { bloqueada: true, cortina: `<div class="s" style="font-size:40px">A la mañana, abrís la app…</div>` });
    await v.decir("Esta es <u>Hoy</u>: lo que tenés para hacer en el día.");
    await v.bajar(300);
    await v.decir("Abajo ves tu camión, el recorrido y los avisos.");
    await v.arriba();
    await v.decir(`Antes de salir, cargás el camión. Tocás ${N("Camión")} en la barra de abajo.`);
    await v.tocar(v.f.getByRole("link", { name: /^Camión/ }).last());
    await v.decir(`Tocás ${N("Cargar tubos al camión")}.`, 2200);
    await v.parte("/camion", { camara: codigo(3), cortina: "" });
    await v.tocar(v.f.getByRole("link", { name: "Cargar tubos al camión" }).first());
    await v.decir("Apuntás la cámara a la etiqueta de cada tubo lleno que subís.", 4000);
    await v.espera(2500);
    await v.decir("Si la etiqueta no se lee, escribís el número grabado en el tubo.");
    await v.teclado(numero(4));
    await v.espera(1200);
    await v.p.keyboard.press("Escape");
    await v.decir(`Cuando subiste todos, tocás ${N("Listo, terminé de cargar")}.`);
    await v.tocar(v.f.getByRole("button", { name: "Listo, terminé de cargar" }));
    await expect(v.f.getByRole("heading", { name: "Tu camión" })).toBeVisible();
    await v.decir("Ahora ves qué tubos van arriba del camión.");
    await v.fin("Seguí con el video E2: entregar y retirar.");
  });

  await grabar(new Video("E2", "Empleado: entregar y retirar", "E2-Empleado-entregar-y-retirar", "empleado"), async (v) => {
    await v.parte("/", { camara: codigo(2) });
    await v.decir(`Llegás al cliente. Tocás ${N("Escanear un tubo")}.`);
    await v.tocar(v.f.getByRole("link", { name: /Escanear un tubo/ }).first());
    await v.decir("Apuntás a la etiqueta del tubo que vas a dejar.", 3800);
    await expect(v.f.getByText(codigo(2))).toBeVisible({ timeout: 20_000 });
    await v.decir(`Tubo lleno: tocás ${N("Lo dejo en un cliente")}.`);
    await v.tocar(v.f.getByRole("button", { name: /Lo dejo en un cliente/ }));
    await expect(v.f.getByText(/Ubicación guardada/)).toBeVisible({ timeout: 20_000 });
    await v.decir("La app sabe dónde estás y te sugiere el cliente.");
    await v.tocar(v.f.getByRole("button", { name: "Sí, es acá" }));
    await expect(v.f.locator("[data-contador-visita]")).toContainText("1 tubo");
    await v.decir("Ahora retirás un vacío del mismo cliente: lo escaneás o escribís el número.");
    await v.teclado(numero(13));
    await v.espera(1200);
    await v.p.keyboard.press("Escape");
    await v.espera(800);
    await v.decir("La visita junta lo que dejaste y lo que retiraste. Al terminar:");
    await v.tocar(v.f.getByRole("link", { name: "Terminar y firmar" }));
    await v.decir("El cliente firma con el dedo y ponés su nombre.");
    await v.firmar("Juan Pérez");
    await v.tocar(v.f.getByRole("button", { name: "Guardar remito" }));
    await expect(v.f.getByRole("heading", { name: "Listo." })).toBeVisible({ timeout: 30_000 });
    await v.listo();
    await v.decir("Listo: el remito queda guardado con la firma.");
    await v.tocar(v.f.getByText("Mandar remito por WhatsApp"), { sinTocar: true });
    await v.decir("Con este botón se lo mandás al cliente por WhatsApp.", 3400);
    await v.fin("Seguí con el video E3: cobrar y cliente nuevo.");
  });

  await grabar(new Video("E3", "Empleado: cobrar y cliente nuevo", "E3-Empleado-cobrar-y-cliente-nuevo", "empleado"), async (v) => {
    await v.parte(`/clientes/${cliente(4)}`);
    await v.decir(`Si un cliente te paga, abrís su ficha y tocás ${N("Cargar un pago")}.`);
    await v.tocar(v.f.getByRole("link", { name: /Cargar (un )?pago/ }).first());
    await v.decir("Paso 1: cuánto te pagó.");
    await v.escribir(v.f.getByLabel("Importe"), "15000");
    await v.tocar(v.f.getByRole("button", { name: "Seguir", exact: true }));
    await v.decir("Paso 2: cómo te pagó.");
    await v.tocar(v.f.getByRole("button", { name: "Efectivo", exact: true }));
    await v.tocar(v.f.getByRole("button", { name: "Seguir", exact: true }));
    await v.decir("Paso 3: si tenés comprobante, le sacás una foto. Si no:");
    await v.tocar(v.f.getByRole("button", { name: "No tengo comprobante" }));
    await v.decir(`Paso 4: revisás y tocás ${N("Guardar pago")}.`);
    await v.tocar(v.f.getByRole("button", { name: "Guardar pago" }));
    await v.espera(1500);
    await v.decir("El pago le llega al dueño para que lo confirme.");
    await v.ir(`/visita/cliente/nuevo?volver=${encodeURIComponent("/escanear")}`);
    await v.decir("¿Un cliente nuevo? Al dejar un tubo, en «¿Dónde lo dejás?» tocás <u>Cliente nuevo</u>.");
    await v.escribir(v.f.getByLabel(/^Nombre/).first(), "Herrería Los Álamos");
    await v.decir("Ponés el nombre y el teléfono si lo tenés. La ubicación se guarda sola con la entrega.");
    await v.tocar(v.f.getByRole("button", { name: /Guardar/ }).last(), { sinTocar: true });
    await v.decir(`Y tocás ${N("Guardar cliente")}. El dueño completa el resto después.`, 3600);
    await v.fin("Seguí con el video E4: cerrar el día.");
  });

  await grabar(new Video("E4", "Empleado: cerrar el día", "E4-Empleado-cerrar-el-dia", "empleado"), async (v) => {
    await v.parte("/camion");
    await v.decir("Al volver al galpón, en <u>Camión</u> ves lo que quedó arriba y lo que hiciste hoy.");
    await v.bajar(350);
    await v.arriba();
    await v.decir(`Tocás ${N("Cerrar el día")}.`, 2200);
    await v.tocar(v.f.getByRole("link", { name: "Cerrar el día" }));
    await v.decir("Escaneás (o escribís) cada tubo que bajás del camión.");
    await v.teclado(numero(4));
    await v.espera(900);
    await v.teclado(numero(3));
    await v.espera(900);
    await v.teclado(numero(13));
    await v.espera(900);
    await v.p.keyboard.press("Escape");
    await v.decir(`Tocás ${N("Terminar y cerrar el día")}. Si falta bajar algún tubo, la app te avisa.`);
    await v.tocar(v.f.getByRole("button", { name: "Terminar y cerrar el día" }));
    await v.espera(1500);
    await v.decir("Listo, día cerrado. Si algo no anda, en el menú está «Reportar un problema».", 3800);
    await v.fin("Cualquier duda, mirá el manual del empleado en PDF.");
  });
});

test("videos · dueño", async () => {
  test.setTimeout(90 * 60_000);
  // Facturas viejas de ejemplo (QA-TEST: se borran con los clientes) para que Cobros y la cuenta corriente muestren deuda.
  if (!SOLO || ["07", "08", "11"].some((x) => SOLO.includes(x))) {
    await db.from("facturas").insert([
      { cliente_id: cliente(2), numero: "0003-00001234", fecha: "2026-10-05", importe: 45360 },
      { cliente_id: cliente(4), numero: "0003-00001240", fecha: "2026-11-02", importe: 28500 },
    ]);
  }

  await grabar(new Video("01", "Entrar y la pantalla Hoy", "01-Entrar-y-pantalla-Hoy", "duenio"), async (v) => {
    await v.parte("/login", { sinSesion: true });
    await v.decir("La primera vez entrás con tu <u>mail</u> y tu <u>contraseña</u>.");
    await v.escribir(v.f.getByLabel("Mail o usuario"), "weldingpilar@hotmail.com");
    await v.escribir(v.f.getByLabel("Contraseña"), "contraseña");
    await v.decir("Tocás <span style='color:#ffb38f'>Entrar</span>. Después la app te pide que elijas una clave de 4 números.", 3200);
    await v.tocar(v.f.getByRole("button", { name: "Entrar", exact: true }), { sinTocar: true });
    await v.parte("/", { bloqueada: true, cortina: `<div class="s" style="font-size:40px">Desde ahí, cada vez que abrís la app…</div>` });
    await v.decir("Esta es <u>Hoy</u>, la pantalla de inicio. Te dice qué hay que hacer hoy.");
    await v.tocar(v.f.getByRole("link", { name: /Escanear un tubo/ }).first(), { sinTocar: true });
    await v.decir("El botón naranja grande sirve para casi todo: <u>escanear un tubo</u>.");
    await v.decir("<u>Para hoy</u>: pruebas vencidas, pagos a confirmar, el recorrido y lo que te deben.");
    await v.bajar(330);
    await v.decir("<u>Tus tubos</u>: cuántos hay en clientes, llenos, vacíos, afuera y en el camión.");
    await v.bajar(420);
    await v.decir("Más abajo, los <u>últimos movimientos</u>. Tocás cualquiera para ver el tubo.");
    await v.arriba();
    await v.decir("Abajo está la barra: Hoy, Mapa, Escanear, Clientes y Avisos.", 3000);
    await v.tocar(v.f.getByRole("button", { name: /^Menú/ }));
    await v.decir("Con el botón de arriba a la derecha abrís el resto: Tubos, Cobros, Recorrido, Tandas y Configuración.", 4200);
    await v.p.keyboard.press("Escape");
    await v.espera(600);
    await v.fin("Seguí con el video 2: entregar un tubo.");
  });

  await grabar(new Video("02", "Entregar un tubo", "02-Entregar-un-tubo", "duenio"), async (v) => {
    await v.parte("/", { camara: codigo(1) });
    await v.decir("Vas a dejar un tubo lleno en un cliente. Tocás <span style='color:#ffb38f'>Escanear un tubo</span>.");
    await v.tocar(v.f.getByRole("link", { name: /Escanear un tubo/ }).first());
    await v.decir("Apuntás la cámara a la etiqueta del tubo. Cuando la lee, suena un bip.", 4200);
    await expect(v.f.getByText(codigo(1))).toBeVisible({ timeout: 20_000 });
    await v.decir("Aparece el tubo: <u>lleno, en tu galpón</u>. El botón naranja es lo que vas a hacer.");
    await v.tocar(v.f.getByRole("button", { name: /Lo dejo en un cliente/ }));
    await expect(v.f.getByText(/Ubicación guardada/)).toBeVisible({ timeout: 20_000 });
    await v.decir("Con el GPS, la app te sugiere el cliente donde estás parado.");
    await v.tocar(v.f.getByRole("button", { name: "Sí, es acá" }));
    await expect(v.f.locator("[data-contador-visita]")).toContainText("1 tubo");
    await v.decir("Si dejás más tubos, los escaneás uno atrás del otro. Cuando terminás:");
    await v.tocar(v.f.getByRole("link", { name: "Terminar y firmar" }));
    await v.decir("El cliente firma con el dedo y ponés su nombre.");
    await v.firmar("Juan Pérez");
    await v.decir("Tocás <span style='color:#ffb38f'>Guardar remito</span>.", 2200);
    await v.tocar(v.f.getByRole("button", { name: "Guardar remito" }));
    await expect(v.f.getByRole("heading", { name: "Listo." })).toBeVisible({ timeout: 30_000 });
    await v.listo();
    await v.decir("Listo: el remito queda guardado con la firma y la ubicación.");
    await v.tocar(v.f.getByText("Mandar remito por WhatsApp"), { sinTocar: true });
    await v.decir("Con <u>Mandar remito por WhatsApp</u> se lo mandás al cliente. También podés ver el PDF.", 4000);
    await v.fin("Seguí con el video 3: retirar un tubo.");
  });

  await grabar(new Video("03", "Retirar un tubo", "03-Retirar-un-tubo", "duenio"), async (v) => {
    await v.parte("/", { camara: codigo(12) });
    await v.decir(`Para retirar un tubo de un cliente, también tocás ${N("Escanear un tubo")}.`);
    await v.tocar(v.f.getByRole("link", { name: /Escanear un tubo/ }).first());
    await v.decir("Apuntás a la etiqueta.", 3600);
    await expect(v.f.getByText(codigo(12))).toBeVisible({ timeout: 20_000 });
    await v.decir(`El tubo está en un cliente. Lo natural es retirarlo: ${N("Lo retiro vacío")}.`);
    await v.tocar(v.f.getByRole("button", { name: /Lo retiro vacío/ }));
    await v.tocar(v.f.getByRole("button", { name: "Sí, lo retiro" }));
    await expect(v.f.getByText(/Ubicación guardada/)).toBeVisible({ timeout: 20_000 });
    await v.decir("La app te sugiere el cliente donde estás.");
    await v.tocar(v.f.getByRole("button", { name: "Sí, es acá" }));
    await v.decir("Terminás y el cliente firma, igual que en una entrega.");
    await v.tocar(v.f.getByRole("link", { name: "Terminar y firmar" }));
    await v.firmar("Juan Pérez");
    await v.tocar(v.f.getByRole("button", { name: "Guardar remito" }));
    await expect(v.f.getByRole("heading", { name: "Listo." })).toBeVisible({ timeout: 30_000 });
    await v.listo();
    await v.decir("Listo: el tubo vuelve a tu galpón como vacío y deja de contar el alquiler.", 3800);
    await v.ir(`/tubos/${tubo(15)}/accion`);
    await v.decir("Con <u>Otras opciones</u> ves todo lo que se puede hacer con un tubo. Por ejemplo, de uno en un cliente:");
    await v.decir("<u>Lo retiro lleno</u> (lo devolvió sin usar) o <u>Pasarlo a otro cliente</u>.", 3800);
    await v.fin("Seguí con el video 4: tubos y hoja de vida.");
  });

  await grabar(new Video("04", "Tubos y hoja de vida", "04-Tubos-y-hoja-de-vida", "duenio"), async (v) => {
    await v.parte("/tubos");
    await v.decir("En <u>Tubos</u> (menú de arriba) están todos tus tubos.");
    await v.decir("Arriba podés filtrar: en clientes, llenos, vacíos, afuera, en el camión.");
    await v.tocar(v.f.getByRole("button", { name: /^En clientes/ }));
    await v.decir("Por ejemplo, <u>En clientes</u>: cada uno con el cliente y los días que lleva.");
    await v.tocar(v.f.getByRole("button", { name: /^Llenos/ }));
    await v.decir("<u>Llenos</u>: los que tenés listos para entregar.");
    await v.ir(`/tubos/${tubo(15)}`);
    await v.decir("Tocás un tubo y ves su <u>hoja de vida</u>: dónde está, la prueba hidráulica y todo lo que pasó.");
    await v.bajar(420);
    await v.decir("Cada entrega, retiro, recarga y prueba, con la fecha y quién lo hizo.");
    await v.bajar(420);
    await v.ir("/tubos/nuevo");
    await v.decir(`Para sumar tubos nuevos: en Tubos tocás ${N("Agregar tubos")}. Elegís gas, capacidad y la prueba hidráulica…`);
    await v.decir("…y escaneás las etiquetas una atrás de la otra.", 3000);
    await v.fin("Seguí con el video 5: mandar a recargar.");
  });

  await grabar(new Video("05", "Mandar a recargar (tandas)", "05-Mandar-a-recargar", "duenio"), async (v) => {
    await v.parte("/tandas", { camara: codigo(9) });
    await v.decir("Los vacíos se mandan a recargar en <u>tandas</u>. Menú › Tandas.");
    await v.tocar(v.f.getByRole("link", { name: /Armar tanda nueva/ }));
    await v.decir("Elegís a dónde van: a recarga o a prueba hidráulica, y el proveedor.");
    await v.escribir(v.f.getByLabel("Proveedor o lugar (opcional)"), "Recargas del Norte");
    await v.tocar(v.f.getByRole("button", { name: "Armar y escanear los tubos" }));
    await v.decir("Escaneás cada tubo que sale.", 3800);
    await expect(v.f.getByText(new RegExp(numero(9))).first()).toBeVisible({ timeout: 20_000 });
    await v.teclado(numero(10));
    await v.espera(1000);
    await v.p.keyboard.press("Escape");
    await v.decir(`Tocás ${N("Listo, terminé")}.`, 2200);
    await v.tocar(v.f.getByRole("button", { name: "Listo, terminé" }));
    await expect(v.f.getByText("Armando, por salir").first()).toBeVisible({ timeout: 20_000 });
    await v.listo();
    await v.decir(`Cuando el camión del proveedor se la lleva, tocás ${N("Salió la tanda")}.`);
    await v.tocar(v.f.getByRole("button", { name: /Salió la tanda/ }).first());
    await v.decir("Confirmás el día que salió.", 2200);
    await v.tocar(v.f.getByRole("button", { name: "Salió", exact: true }));
    await v.espera(1500);
    await v.decir("Cuando vuelve, tocás <u>Volvió</u> y los tubos quedan llenos en tu galpón.", 3800);
    await v.fin("Seguí con el video 6: clientes.");
  });

  await grabar(new Video("06", "Clientes", "06-Clientes", "duenio"), async (v) => {
    await v.parte("/clientes?filtro=con_tubos");
    await v.decir("En <u>Clientes</u> buscás por nombre, dirección o CUIT, y filtrás.");
    await v.decir("Cada cliente dice cuántos tubos tiene y si te debe.");
    await v.tocar(v.f.getByRole("link", { name: /Talleres Pilar/ }).first());
    await v.decir("La ficha: arriba lo que te debe. Abajo los botones para hablarle.");
    await v.tocar(v.f.getByRole("link", { name: "WhatsApp" }), { sinTocar: true });
    await v.decir("<u>WhatsApp</u>, <u>Llamar</u> y <u>Cómo llegar</u> (abre Google Maps).");
    await v.bajar(380);
    await v.decir("Más abajo, los tubos que tiene, con los días que lleva cada uno.");
    await v.arriba();
    await v.tocar(v.f.getByRole("link", { name: "Editar" }).first());
    await v.decir("Con <u>Editar</u> cambiás sus datos: teléfono, dirección y ubicación en el mapa.");
    await v.ir("/clientes/nuevo");
    await v.decir(`Para uno nuevo: en Clientes, ${N("Nuevo")}. Solo el nombre es obligatorio.`);
    await v.ir("/clientes/importar");
    await v.espera(2500);
    await v.decir("Y con <u>Cargar varios</u> subís una planilla de Excel o las facturas del Facturador Móvil.", 3800);
    await v.fin("Seguí con el video 7: cuenta corriente.");
  });

  await grabar(new Video("07", "Cuenta corriente: facturas y pagos", "07-Cuenta-corriente", "duenio"), async (v) => {
    await v.parte(`/clientes/${cliente(2)}?ver=cuenta`);
    await v.decir("En la ficha del cliente, la pestaña <u>Cuenta corriente</u>: lo que te debe.");
    await v.decir("El alquiler se suma solo, pero la deuda empieza cuando cargás la factura.");
    await v.decir(`Hacés la factura en el Facturador Móvil y acá tocás ${N("Cargar factura")}.`);
    await v.tocar(v.f.getByRole("link", { name: /Cargar factura/ }).first());
    await v.escribir(v.f.getByLabel("Número de factura"), "0003-00001301");
    await v.decir("Ponés el número, la fecha y el importe. Podés adjuntar el PDF.");
    await v.p.waitForTimeout(200);
    await v.f.getByLabel("Importe").first().fill("");
    await v.escribir(v.f.getByLabel("Importe"), "22680");
    await v.tocar(v.f.getByRole("button", { name: "Guardar factura" }));
    await v.decir("La factura queda en la cuenta. Cuando te pagan:");
    await v.tocar(v.f.getByRole("link", { name: /Cargar pago/ }).first());
    await v.decir("Paso 1: cuánto te pagó.");
    await v.escribir(v.f.getByLabel("Importe"), "20000");
    await v.tocar(v.f.getByRole("button", { name: "Seguir", exact: true }));
    await v.decir("Paso 2: cómo (efectivo, transferencia, cheque) y la fecha.");
    await v.tocar(v.f.getByRole("button", { name: "Transferencia", exact: true }));
    await v.tocar(v.f.getByRole("button", { name: "Seguir", exact: true }));
    await v.decir("Paso 3: le sacás foto al comprobante, o «No tengo comprobante».");
    await v.tocar(v.f.getByRole("button", { name: "No tengo comprobante" }));
    await v.decir(`Paso 4: revisás. El pago se descuenta de la factura más vieja. ${N("Guardar pago")}.`);
    await v.tocar(v.f.getByRole("button", { name: "Guardar pago" }));
    await v.espera(1200);
    await v.decir("La cuenta se actualiza sola.");
    await v.tocar(v.f.getByRole("link", { name: /Recordarle por WhatsApp/ }), { sinTocar: true });
    await v.decir("Con <u>Recordarle por WhatsApp</u> le mandás un mensaje con lo que debe.", 3600);
    await v.fin("Seguí con el video 8: cobros y avisos.");
  });

  await grabar(new Video("08", "Cobros y avisos", "08-Cobros-y-avisos", "duenio"), async (v) => {
    await v.parte("/cobros");
    await v.decir("En <u>Cobros</u> (menú de arriba) ves la plata de todos los clientes.");
    await v.decir("Lo que hay para facturar este mes, lo que te deben y los pagos a confirmar.");
    await v.ir("/cobros?ver=deben");
    await v.decir("<u>Te deben</u>: quién debe, cuánto y hace cuánto venció.");
    await v.ir("/cobros?ver=confirmar");
    await v.decir("<u>A confirmar</u>: los pagos que cargó el empleado. Los revisás y confirmás.");
    await v.ir("/avisos");
    await v.decir("En <u>Avisos</u> (campanita) está lo que necesita atención.");
    await v.decir("Pruebas por vencer, tubos que hace mucho están en un cliente, deudas.");
    await v.bajar(400);
    await v.decir("Tocás un aviso para ir directo. Si no es para hoy, lo podés posponer.", 3600);
    await v.fin("Seguí con el video 9: mapa y recorrido.");
  });

  await grabar(new Video("09", "Mapa y recorrido", "09-Mapa-y-recorrido", "duenio"), async (v) => {
    const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
    const { data: reales } = await db.from("paradas").select("cliente_id").eq("fecha", hoy);
    const qa = new Set([1, 2, 3, 4, 5].map(cliente));
    const hayReales = (reales ?? []).some((x) => !qa.has(x.cliente_id ?? ""));
    await v.parte("/mapa?ver=recorrido");
    await v.decir("En <u>Mapa</u> armás el <u>recorrido</u> del día: a qué clientes vas.");
    if (!hayReales) {
      for (const [n, buscar, nombre, que] of [[1, "Ruta 8 km", "Metalúrgica Del Viso", "Retirar vacíos"], [4, "Ruta 25", "Soldaduras Ruta 8", "Llevar llenos"]] as const) {
        await v.tocar(v.f.getByRole("button", { name: "Agregar parada" }).first());
        if (n === 1) await v.decir("Buscás el cliente por nombre o dirección y elegís qué vas a hacer.", 2600);
        await v.escribir(v.f.getByLabel("¿Qué cliente?"), buscar);
        await v.tocar(v.f.getByRole("button", { name: new RegExp(nombre) }).first());
        await v.tocar(v.f.getByRole("button", { name: que }));
        await v.tocar(v.f.getByRole("button", { name: "Sumar al recorrido" }));
        await expect(v.f.getByText(/^Agregando/)).toHaveCount(0, { timeout: 20_000 });
        await v.espera(800);
      }
      await v.decir("El primero está arriba. Cuando entregás o retirás ahí, la parada se marca sola.");
      await v.tocar(v.f.getByRole("link", { name: /Cómo llegar/ }).first(), { sinTocar: true });
      await v.decir("<u>Cómo llegar</u> abre Google Maps con la dirección.", 3000);
    }
    await v.ir("/mapa?ver=clientes");
    await v.espera(2000);
    await v.decir("En <u>Clientes</u> del mapa ves dónde está cada uno, con sus tubos.", 3600);
    await v.fin("Seguí con el video 10: configuración.");
  });

  await grabar(new Video("10", "Configuración y empleados", "10-Configuracion-y-empleados", "duenio"), async (v) => {
    await v.parte("/configuracion");
    await v.decir("En <u>Configuración</u> (menú de arriba) están los datos del negocio y los precios.");
    await v.ir("/configuracion/precios");
    await v.decir("<u>Precios</u>: el alquiler por mes y el acarreo, por gas y capacidad.");
    await v.ir("/configuracion/avisos");
    await v.decir("<u>Avisos</u>: cuándo te avisa la app (por ejemplo, días antes de que venza la prueba).");
    await v.ir("/configuracion/usuarios");
    await v.decir("En <u>Usuarios</u> creás al empleado.");
    await v.tocar(v.f.getByLabel("Nombre").first());
    await v.escribir(v.f.getByLabel("Nombre").first(), "Martín");
    await v.escribir(v.f.getByLabel("Usuario").first(), "martin");
    await v.decir("Le ponés nombre, un usuario y una contraseña. Él entra con eso, sin mail.");
    await v.tocar(v.f.getByRole("button", { name: "Crear usuario" }), { sinTocar: true });
    await v.decir(`Tocás ${N("Crear usuario")}. Si se olvida la contraseña, acá mismo le ponés una nueva.`, 3800);
    await v.fin("Seguí con el video 11: en la compu.");
  });

  await grabar(new Video("11", "En la compu", "11-En-la-compu", "duenio", "compu"), async (v) => {
    await v.parte("/");
    await v.decir("En la compu es la misma app, con más lugar. El menú está arriba.");
    await v.decir("Arriba a la derecha está el buscador: escribís el número de un tubo o pasás el lector USB.");
    await v.ir("/tubos");
    await v.decir("<u>Tubos</u>: la lista completa, con los filtros.");
    await v.ir(`/clientes/${cliente(2)}`);
    await v.decir("<u>Clientes</u>: la lista a la izquierda y la ficha a la derecha.");
    await v.ir(`/clientes/${cliente(2)}?ver=cuenta`);
    await v.decir("La cuenta corriente, para cargar facturas y pagos cómodo desde la compu.");
    await v.ir("/cobros");
    await v.decir("<u>Cobros</u>: el mes para facturar, lo que te deben y lo que hay que confirmar.");
    await v.ir("/mapa?ver=recorrido");
    await v.espera(1500);
    await v.decir("<u>Mapa y recorrido</u>: armás el recorrido del día en la pantalla grande.");
    await v.fin("Todo lo que hacés en la compu se ve al instante en el celu, y al revés.");
  });
});
