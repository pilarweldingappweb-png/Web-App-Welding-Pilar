# Avances por fase

## Fase 1 · Datos y acceso (2026-12-11)

- Base en Supabase: 7 migraciones (esquema, RLS, vistas del empleado, movimientos, visitas y remitos, pagos FIFO, storage, permisos), seed y `limpiar-datos-prueba.sql`.
- Acceso: login con mail o usuario, clave de 4 números por dispositivo (PBKDF2), bloqueo al abrir y a los 10 min, menú con cerrar sesión, Configuración → Usuarios.
- Tests: 23 de unidad, 35 de RLS contra la base real y 30 e2e (celu y compu) en verde.
- Pruebas del plan que ya pasan: 1.1–1.6, 1.8, 1.9, 1.10, 1.11, 1.12, 10.5 y 7.10. Además 2.11–2.16 y 6.5, 6.6 y 6.10 a nivel base de datos (falta su pantalla). 1.7 (instalar el ícono) se prueba en un celular real.
- Hallazgo corregido: si se tocaba "Entrar" antes de que cargara la página, la contraseña podía quedar en la dirección.

## Fase 2 · Escaneo y movimientos (2026-12-11)

- Pantallas: escanear (cámara, linterna, acercar, entrada manual), alta de tubo y censo, "¿Qué hacés con este tubo?", "¿Dónde lo dejás?" con GPS, visita, firma, Listo con WhatsApp, cliente nuevo; remito PDF y link público.
- Tests: 37 de unidad, 39 de RLS y 36 e2e en verde (flujo completo de entrega y retiro en celu).
- Pruebas del plan que ya pasan: 2.5–2.17 (2.9 con un tubo), 3.1–3.9, 3.12–3.15. 2.18 (baja) a nivel base; su pantalla va en la Fase 3.
- Para probar en celulares reales: 2.1–2.4 (lectura de etiquetas, linterna) y 3.10–3.11 (WhatsApp abre el chat).

## Fase 3 · Tubos y operación (2026-12-12)

- Pantallas: hoja de vida (historial, mapa, prueba, cambio de fecha, baja, etiqueta Code 128), lista de tubos, tandas (armar, salida y vuelta escaneando, certificado), Tu camión (cargar, lo hecho hoy, cerrar el día con faltantes).
- Tests: 43 de unidad, 44 de RLS y 39 e2e en verde.
- Pruebas del plan que ya pasan: 4.1–4.4, 4.5 (cálculo), 4.6–4.11, 4.13, 4.14 y 2.18. 4.12 (entregar y retirar con el camión) pasa a nivel base.

## Fase 4 · Alquiler y acarreo (2026-12-13)

- Base: precio vigente, condición del cliente por fecha, cargos de alquiler (mes vencido) y de acarreo, cobro del mes y alquiler por tubo en el año.
- Pantallas: Cobro del mes con detalle y Excel, lista de clientes con buscador, ficha del cliente (alquiler con barra de días, "Cambiar" condición, Llamar, WhatsApp, Cómo llegar), versión simple para el empleado.
- Tests: 46 de unidad, 52 de RLS (casos A–H contra la base) y 43 e2e en verde.
- Pruebas del plan que ya pasan: 5.1–5.8, 5.10–5.13; 5.9 (recambio) por regla de estadías.

## Fase 5 · Cuenta corriente (2026-12-14)

- Cargar factura (con PDF o foto achicada) y cargar pago (medio, cheque, comprobante, factura elegida, saldo a favor); el del empleado queda a confirmar.
- Cuenta corriente en la ficha del cliente con saldo después de cada movimiento y borrar pago con motivo; Cobros con Te deben y Pagos a confirmar.
- Tests: 50 de unidad, 57 de RLS (FIFO F1/F2, factura elegida, a confirmar, rechazo) y 46 e2e en verde.
- Pruebas del plan que ya pasan: 6.1–6.12 y 6.14 (6.13 y 6.15 en la Fase 6).

## Fase 6 · Avisos e inicio (2026-12-15)

- Avisos calculados en la base (por rol) con contador en el menú; inicio del dueño (celu y compu) y del empleado.
- Recorrido del día con mapa, orden, Google Maps y pedidos por teléfono; mapa de clientes con tarjeta y "Sin ubicación".
- Tests: 56 de unidad, 63 de RLS y 52 e2e en verde (uno de acceso es lento bajo carga y pasa solo).
- Pruebas del plan que ya pasan: 6.13, 6.15, 7.1, 8.1–8.16.

## Fase 7 · Compu y configuración (2026-12-16)

- Configuración: negocio y logo (sale en el remito), precios con fecha de vigencia, alquiler, tipos de gas y umbrales de avisos.
- Recuperar la contraseña del dueño por mail. Compu: buscador/lector USB que abre la ficha, tabla de tubos con ficha al costado, clientes en dos columnas con indicadores.
- Tests: 56 de unidad, 63 de RLS y 57 e2e en verde.
- Pruebas del plan que ya pasan: 9.1–9.4, 5.10 desde la pantalla; 9.5 queda para el pulido (Fase 8).

## Fase 8 · Pulido y entrega (2026-12-17)

- Keep-alive diario, copia de seguridad semanal con restauración documentada y manual del dueño con capturas.
- Desbordes de 1440 a 320 px, letra grande, axe e Inicio sin scroll verificados; archivos privados probados contra la base.
- Tests: 56 de unidad, 66 de RLS y 59 e2e en verde.
- Pruebas del plan que ya pasan: 9.5, 9.11–9.15 (axe), 10.3–10.7. Quedan para la entrega: 10.8–10.15 (deploy, restauración real, datos y usuarios reales, capacitación).

## Revisión de entrega (2026-12-11)

- Recorrido automático de 33 pantallas × 5 tamaños × 2 roles con capturas, estados (cargando, vacío, error, sin conexión, red lenta) y todos los botones y links: `pnpm qa:recorrido` y `pnpm qa:hojas`. Informe en docs/QA-ENTREGA.md.
- 9 errores corregidos (sin conexión, nombres aplastados a 320 px, 404 en inglés, etiqueta del seed, botones naranjas, links chicos, nombre accesible de Avisos). Lighthouse en el celu: accesibilidad 100.
- Tests: 56 de unidad, 66 de RLS y 61 e2e en verde.
- Pruebas del plan que ya pasan: 10.1. Quedan con celular real: 1.7, 2.1–2.4, 3.11, 9.13, 10.2; para la entrega: 10.8–10.15.

## Revisión de entrega, segunda vuelta (2026-12-13)

- Mapa sin "This page couldn't load" (Leaflet directo), pantallas de error en castellano y registro de errores en Configuración.
- Encabezado sólido, Inicio sin scroll a 390 × 664 y 375 × 667 a cualquier hora, pines por alquiler y prueba, tarjeta del cliente fuera del mapa.
- Cargar varios clientes desde una planilla (.xlsx o .csv) y cliente rápido desde la entrega.
- Tests: 69 de unidad, 71 de RLS y 72 e2e en verde.
- Pruebas del plan que ya pasan: 5.14–5.17; 5.18 en pantalla (GPS y contactos con celular real).

## Compartir facturas y revisión de QA como dueña (2026-12-13)

- Compartir hacia la app (Android): el PDF del Facturador abre Cargar factura (prueba 6.16).
- Revisión de QA: Inicio que suma, paradas editables, navegación con Menú y volver, editar y desactivar cliente con ubicación en el mapa, lector USB, "Lo retiro lleno".
- Tests: 73 de unidad, 74 de RLS y e2e en verde (dos fallas arregladas y repetidas aparte).

## Revisión de QA, segunda tanda (2026-12-13)

- Avisos con globito de lo nuevo, posponer y mandar a prueba; recorrido que dice qué hacer; Llevar llenos controlado; tandas vacías; camión con tubos de otro día; pendiente de facturar.
- Pantallas: Inicio completo en celus altos y tablet, celus chicos sin "…".
- Tests: 75 de unidad, 77 de RLS y e2e en verde (3 fallas de la corrida larga repetidas aparte: dos por login lento y una arreglada).

## Revisión de QA, tercera tanda (2026-12-13)

- Avisos vistos en la base, por usuario; posponer del empleado solo para él; limpieza de 90 días en el cron diario.
- Tandas con estado (armando, afuera, volvió) y botón "Salió la tanda" con fecha; "Mandar a prueba" nunca suma a una que salió. Datos de prueba de las tandas del 11/12 y 12/12 corregidos.
- Prueba por vencer: aviso amarillo, "Lo mando a prueba" primero y confirmación al entregar o cargar; plazo nuevo en Configuración.
- Tablet con el diseño del celu hasta 640 px; logo nunca partido.

## Tubos trabados y recorrido completo (2026-12-14)

- P1088765WP y P1140210WP corregidos con un ajuste; la limpieza de los tests ya no toca tandas ni movimientos ajenos.
- Chequeo de integridad (SQL y test) y recorrido completo con clicks como dueño y empleado, que limpia y verifica al final.
- "Desde hoy" de la lista de tubos con la fecha de Argentina; P1120455WP vuelve a Avisos.

## Cargar varios clientes ampliado y revisión completa (2026-12-14)

- Cargar varios: facturas del Facturador Móvil en PDF (varias juntas, con pdf.js), .txt de ventas, PDF con lista, planillas propias con columnas a elegir (se recuerdan) y "Completar los datos que faltan".
- Cliente: email, localidad, condición frente al IVA, link de Google Maps y precio propio; lo opcional plegado en "Más datos (opcional)".
- Revisión 14/12 (puntos 1 a 35): llenos con prueba vencida en "Llenos" y en rojo, parada hecha no tapa al tubo parado, Cobros compacto con pestañas, Configuración en secciones, pantalla de clave en celus bajos, ficha del cliente, menú, camión y tablas.
- Migración `20261221120000_importar_ampliado` aplicada. Textos de los dos ajustes corregidos (solo el texto).
