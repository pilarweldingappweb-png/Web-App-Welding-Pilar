/**
 * Errores traducidos a frases simples con la acción a seguir (§11). Nunca texto técnico.
 * Los códigos de negocio los levanta la base con `raise exception '<codigo>'`.
 */

import { ultimoPedidoSinSesion } from "./sesion-perdida";

const FRASES: Record<string, string> = {
  // Base de datos (supabase/migrations)
  sin_permiso: "No tenés permiso para hacer esto. Si hace falta, pedíselo al dueño.",
  tubo_no_existe: "No encontramos ese tubo. Revisá el número y probá de nuevo.",
  cliente_no_existe: "No encontramos ese cliente. Elegilo de nuevo de la lista.",
  factura_no_existe: "No encontramos esa factura. Elegila de nuevo.",
  transicion_invalida: "No se puede hacer eso con este tubo ahora.",
  requiere_confirmacion: "Confirmá para seguir.",
  ph_vencida: "Este tubo tiene la prueba hidráulica vencida: no se puede entregar.",
  falta_cliente: "Elegí a qué cliente se lo dejás.",
  numero_invalido: "Revisá el número: usá solo números, letras y guiones.",
  falta_nombre: "Escribí el nombre del cliente.",
  falta_motivo: "Escribí el motivo para seguir.",
  falta_fecha_prueba: "Poné la fecha de la prueba hidráulica nueva.",
  visita_invalida: "Esta visita ya se cerró. Empezá una nueva desde Escanear.",
  visita_vacia: "Todavía no hay tubos en esta visita. Escaneá al menos uno.",
  importe_invalido: "Poné un importe mayor a cero.",
  nota_larga: "La nota es muy larga: hasta 300 letras.",
  duplicado: "Eso ya estaba cargado.",
  fecha_invalida: "Revisá la fecha.",
  no_existe: "No encontramos lo que buscabas. Volvé atrás y probá de nuevo.",
  telefono_invalido: "Ese número no parece un teléfono. Escribilo con el código de área.",
  formato_invalido: "El logo tiene que ser una imagen PNG o JPG.",
  retiro_sin_tubos: "Este cliente no tiene tubos tuyos para retirar.",
  retiro_mas_que_tubos: "El cliente no tiene tantos tubos para retirar.",
  entrega_sin_llenos: "No tenés tubos llenos para llevar: en el galpón no hay ninguno con la prueba al día.",
  entrega_mas_que_llenos: "No tenés tantos tubos llenos para llevar.",
  tanda_con_tubos: "Esta tanda ya tiene tubos: no se puede borrar.",
  tanda_ya_salio: "Esa tanda ya salió: no se le suman tubos. Armá una nueva.",
  tanda_vacia: "La tanda no tiene tubos: sumá alguno antes de marcar que salió.",
  // Acceso
  sesion_vencida: "Se cerró tu sesión. Entrá de nuevo con tu mail o usuario.",
  credenciales: "El mail o usuario y la contraseña no coinciden. Revisalos y probá de nuevo.",
  desactivado: "Este usuario está desactivado. Hablá con el dueño.",
  sin_conexion: "Sin conexión. Lo que cargaste no se perdió: tocá Reintentar cuando vuelva la señal.",
  demasiados_intentos: "Probaste muchas veces seguidas. Esperá unos minutos y probá de nuevo.",
  usuario_existe: "Ya hay un usuario con ese nombre. Elegí otro.",
};

const DESCONOCIDO = "Algo salió mal. Probá de nuevo en un rato.";

export function frase(codigo: string): string {
  return FRASES[codigo] ?? DESCONOCIDO;
}

type ErrorConCodigo = { message?: string; code?: string; status?: number; details?: string | null };

function esObjeto(valor: unknown): valor is ErrorConCodigo {
  return typeof valor === "object" && valor !== null;
}

/** Saca el código conocido de un error de Supabase (PostgREST, Auth) o de red. */
export function codigoDeError(error: unknown): string {
  if (!esObjeto(error)) return "desconocido";
  const mensaje = error.message ?? "";
  const codigo = error.code ?? "";

  if (mensaje in FRASES) return mensaje;
  if (codigo === "23505") return "duplicado";
  if (codigo === "42501") return ultimoPedidoSinSesion() ? "sesion_vencida" : "sin_permiso";
  if (codigo === "PGRST301" || codigo === "PGRST303") return "sesion_vencida";
  if (codigo === "invalid_credentials") return "credenciales";
  if (codigo === "user_banned") return "desactivado";
  if (codigo === "over_request_rate_limit" || error.status === 429) return "demasiados_intentos";
  if (codigo === "email_exists" || codigo === "user_already_exists") return "usuario_existe";
  if (codigo === "session_not_found" || codigo === "refresh_token_not_found") return "sesion_vencida";
  if (/failed to fetch|network|fetch failed|load failed|timed? ?out|aborted/i.test(mensaje)) return "sin_conexion";
  if ((error as { name?: string }).name === "TimeoutError" || (error as { name?: string }).name === "AbortError") return "sin_conexion";
  return "desconocido";
}

export function mensajeDeError(error: unknown): string {
  return frase(codigoDeError(error));
}

/** Detalle de `requiere_confirmacion` o `ph_vencida` ("Figura en GLO Industrial, ¿lo movés?"). */
export function detalleDeError(error: unknown): string | null {
  return esObjeto(error) && typeof error.details === "string" && error.details ? error.details : null;
}
