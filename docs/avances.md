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
