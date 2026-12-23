import { z } from "zod";

/** Dominio ficticio de los usuarios sin mail (§8.10). No recibe mails: es solo un identificador. */
export const DOMINIO_USUARIOS = "usuarios.weldingpilar.com.ar";

export type Rol = "duenio" | "empleado";

/** "cesar" → "cesar@usuarios.weldingpilar.com.ar"; un mail queda igual (en minúsculas). */
export function mailDeIngreso(texto: string): string {
  const limpio = texto.trim().toLowerCase();
  return limpio.includes("@") ? limpio : `${limpio}@${DOMINIO_USUARIOS}`;
}

export const esquemaLogin = z.object({
  usuario: z.string().trim().min(1, "Escribí tu mail o usuario."),
  contrasena: z.string().min(1, "Escribí tu contraseña."),
});
export type DatosLogin = z.infer<typeof esquemaLogin>;

const esquemaContrasena = z
  .string()
  .min(6, "La contraseña tiene que tener 6 letras o números como mínimo.")
  .max(72, "La contraseña es demasiado larga.");

/** Contraseña nueva del dueño (recuperación por mail). */
export const esquemaContrasenaNueva = esquemaContrasena;

export const esquemaUsuarioNuevo = z.object({
  nombre: z.string().trim().min(1, "Escribí el nombre.").max(60, "El nombre es demasiado largo."),
  usuario: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,30}$/, "Usá de 3 a 30 letras o números, sin espacios ni acentos."),
  contrasena: esquemaContrasena,
});
export type DatosUsuarioNuevo = z.infer<typeof esquemaUsuarioNuevo>;

export const esquemaCambioContrasena = z.object({
  id: z.uuid(),
  contrasena: esquemaContrasena,
});

// ─── Rutas (§7) ──────────────────────────────────────────────────────────────

/** Rutas que no piden sesión. */
const PUBLICAS = ["/login", "/recuperar", "/auth/", "/r/", "/api/salud", "/sin-conexion", "/serwist/", "/dev/", "/compartir/"];

/**
 * Rutas solo del dueño. El empleado registra entregas, retiros y remitos, y carga pagos:
 * no ve historiales, saldos, facturas ni el cobro del mes (§1, §7).
 */
const SOLO_DUENIO = [
  "/cobros",
  "/configuracion",
  "/tandas",
  "/mapa",
  "/recorrido",
  "/tubos/nuevo",
  "/clientes/nuevo",
  "/clientes/importar",
  "/facturas",
];

function empiezaCon(pathname: string, prefijo: string): boolean {
  if (prefijo.endsWith("/")) return pathname.startsWith(prefijo) || pathname === prefijo.slice(0, -1);
  return pathname === prefijo || pathname.startsWith(`${prefijo}/`);
}

export function esRutaPublica(pathname: string): boolean {
  return PUBLICAS.some((p) => empiezaCon(pathname, p));
}

const UUID_RUTA = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/**
 * Lo que el empleado puede abrir dentro de /tubos y /clientes. Todo lo demás ahí adentro es del dueño,
 * aunque no exista (QA 14/12: /clientes/cargar daba 404 al empleado y no lo mandaba al Inicio como las otras).
 *  - "¿Qué hacés con este tubo?" (no la lista ni la hoja de vida).
 *  - Cargar un tubo de un cliente (23/12): se lo pueden dar en la calle.
 *  - La lista de clientes (para cargar un pago), la ficha simple y Cargar un pago.
 */
const DEL_EMPLEADO = [
  new RegExp(`^/tubos/${UUID_RUTA}/accion/?$`, "i"),
  /^\/tubos\/de-cliente\/?$/,
  /^\/clientes\/?$/,
  new RegExp(`^/clientes/${UUID_RUTA}/?$`, "i"),
  new RegExp(`^/clientes/${UUID_RUTA}/pago/?$`, "i"),
];

export function esRutaSoloDuenio(pathname: string): boolean {
  if (SOLO_DUENIO.some((p) => empiezaCon(pathname, p))) return true;
  if (empiezaCon(pathname, "/tubos") || empiezaCon(pathname, "/clientes")) return !DEL_EMPLEADO.some((r) => r.test(pathname));
  return false;
}

/** Solo acepta rutas internas para volver después de la clave (evita redirecciones a otros sitios). */
export function destinoSeguro(valor: string | null | undefined): string {
  if (!valor || !valor.startsWith("/") || valor.startsWith("//") || valor.startsWith("/\\")) return "/";
  if (valor.startsWith("/login") || valor.startsWith("/clave")) return "/";
  return valor;
}
