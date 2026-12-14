/** Rutas reales de la app para los barridos e2e (desbordes, axe, errores). */

export const GLO = "00000000-0000-4000-b000-000000000001";
export const TUBO = "00000000-0000-4000-c000-000000000002";
export const PANTALLAS = ["/", "/tubos", "/clientes", "/cobros", "/cobros?ver=deben", "/avisos", "/recorrido", "/mapa", "/tandas", "/camion", "/configuracion"];
/** Todas las rutas reales del dueño para desbordes (§12.4 y QA de entrega §3.4). */
export const TODAS = [
  ...PANTALLAS,
  "/escanear",
  "/cobros?ver=confirmar",
  `/clientes/${GLO}`,
  `/clientes/${GLO}?ver=cuenta`,
  `/clientes/${GLO}/factura`,
  "/facturas/compartida",
  "/facturas/compartida?sin_archivo=1",
  `/clientes/${GLO}/pago`,
  "/clientes/nuevo",
  `/tubos/${TUBO}`,
  `/tubos/${TUBO}/accion`,
  `/visita/cliente?tubo=${TUBO}`,
  "/tubos/nuevo",
  "/tandas/nueva",
  "/camion/cargar",
  "/configuracion/usuarios",
  "/configuracion/negocio",
  "/configuracion/precios",
  "/configuracion/alquiler",
  "/configuracion/gases",
  "/configuracion/avisos",
];
