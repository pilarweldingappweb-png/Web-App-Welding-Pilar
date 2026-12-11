/**
 * Clave de 4 números (§8.6). Es un bloqueo local del dispositivo, no la contraseña de Supabase.
 * Hash PBKDF2-SHA256 con WebCrypto, 150.000 iteraciones y sal aleatoria, guardado en localStorage por usuario.
 */

export const ITERACIONES_CLAVE = 150_000;
export const MAX_INTENTOS = 5;
export const MINUTOS_BLOQUEO = 10;

/** Cookie que le avisa al servidor que el dispositivo está desbloqueado (§7). Vale el id del usuario. */
export const COOKIE_DESBLOQUEO = "wp-desbloqueo";
/** Marca de esta apertura de la app: si falta, se acaba de abrir y se pide la clave. */
export const MARCA_APERTURA = "wp-abierta";
export const CLAVE_ACTIVIDAD = "wp-ultima-actividad";

export type RegistroClave = { v: 1; sal: string; hash: string; iteraciones: number };

const claveRegistro = (usuarioId: string) => `wp-clave:${usuarioId}`;
const claveIntentos = (usuarioId: string) => `wp-clave-intentos:${usuarioId}`;

export function esClaveValida(clave: string): boolean {
  return /^\d{4}$/.test(clave);
}

function aBase64(bytes: Uint8Array): string {
  let texto = "";
  for (const b of bytes) texto += String.fromCharCode(b);
  return btoa(texto);
}

function deBase64(texto: string): Uint8Array<ArrayBuffer> {
  const binario = atob(texto);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

async function derivar(clave: string, sal: Uint8Array<ArrayBuffer>, iteraciones: number): Promise<string> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(clave),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: iteraciones },
    material,
    256,
  );
  return aBase64(new Uint8Array(bits));
}

export async function crearRegistroClave(
  clave: string,
  iteraciones: number = ITERACIONES_CLAVE,
): Promise<RegistroClave> {
  if (!esClaveValida(clave)) throw new Error("La clave tiene que ser de 4 números.");
  const sal = crypto.getRandomValues(new Uint8Array(16));
  return { v: 1, sal: aBase64(sal), hash: await derivar(clave, sal, iteraciones), iteraciones };
}

/** Compara en tiempo constante para no dar pistas por la demora. */
export async function verificarClave(clave: string, registro: RegistroClave): Promise<boolean> {
  if (!esClaveValida(clave)) return false;
  const calculado = await derivar(clave, deBase64(registro.sal), registro.iteraciones);
  if (calculado.length !== registro.hash.length) return false;
  let diferencia = 0;
  for (let i = 0; i < calculado.length; i++) diferencia |= calculado.charCodeAt(i) ^ registro.hash.charCodeAt(i);
  return diferencia === 0;
}

function esRegistro(valor: unknown): valor is RegistroClave {
  if (typeof valor !== "object" || valor === null) return false;
  const r = valor as Record<string, unknown>;
  return (
    r.v === 1 &&
    typeof r.sal === "string" &&
    typeof r.hash === "string" &&
    typeof r.iteraciones === "number" &&
    r.iteraciones > 0
  );
}

// ─── Guardado en el dispositivo ──────────────────────────────────────────────

export function leerRegistro(almacen: Storage, usuarioId: string): RegistroClave | null {
  const texto = almacen.getItem(claveRegistro(usuarioId));
  if (!texto) return null;
  try {
    const valor: unknown = JSON.parse(texto);
    return esRegistro(valor) ? valor : null;
  } catch {
    return null;
  }
}

export function guardarRegistro(almacen: Storage, usuarioId: string, registro: RegistroClave): void {
  almacen.setItem(claveRegistro(usuarioId), JSON.stringify(registro));
  almacen.removeItem(claveIntentos(usuarioId));
}

export function borrarRegistro(almacen: Storage, usuarioId: string): void {
  almacen.removeItem(claveRegistro(usuarioId));
  almacen.removeItem(claveIntentos(usuarioId));
}

export function leerIntentos(almacen: Storage, usuarioId: string): number {
  const n = Number.parseInt(almacen.getItem(claveIntentos(usuarioId)) ?? "0", 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Suma un intento fallido y devuelve cuántos van. */
export function sumarIntento(almacen: Storage, usuarioId: string): number {
  const n = leerIntentos(almacen, usuarioId) + 1;
  almacen.setItem(claveIntentos(usuarioId), String(n));
  return n;
}

export function reiniciarIntentos(almacen: Storage, usuarioId: string): void {
  almacen.removeItem(claveIntentos(usuarioId));
}

/** ¿Pasaron más de 10 minutos sin usar la app? */
export function venceBloqueo(ultimaActividad: number | null, ahora: number): boolean {
  if (ultimaActividad === null || !Number.isFinite(ultimaActividad)) return true;
  return ahora - ultimaActividad > MINUTOS_BLOQUEO * 60_000;
}
