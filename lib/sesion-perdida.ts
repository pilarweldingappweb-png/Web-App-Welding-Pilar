/**
 * Marca del navegador: el último pedido a la base salió sin sesión (se borraron las cookies o venció).
 * Con eso, un rechazo por permisos (42501) se explica como "Se cerró tu sesión" y no como falta de permiso
 * (QA 18/12, F-02). En el servidor nunca se marca.
 */
let sinSesion = false;

export function marcarSinSesion(valor: boolean): void {
  sinSesion = valor;
}

export function ultimoPedidoSinSesion(): boolean {
  return sinSesion;
}
