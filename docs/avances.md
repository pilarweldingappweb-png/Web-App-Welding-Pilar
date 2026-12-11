# Avances por fase

## Fase 1 · Datos y acceso (2026-12-11)

- Base en Supabase: 7 migraciones (esquema, RLS, vistas del empleado, movimientos, visitas y remitos, pagos FIFO, storage, permisos), seed y `limpiar-datos-prueba.sql`.
- Acceso: login con mail o usuario, clave de 4 números por dispositivo (PBKDF2), bloqueo al abrir y a los 10 min, menú con cerrar sesión, Configuración → Usuarios.
- Tests: 23 de unidad, 35 de RLS contra la base real y 30 e2e (celu y compu) en verde.
- Pruebas del plan que ya pasan: 1.1–1.6, 1.8, 1.9, 1.10, 1.11, 1.12, 10.5 y 7.10. Además 2.11–2.16 y 6.5, 6.6 y 6.10 a nivel base de datos (falta su pantalla). 1.7 (instalar el ícono) se prueba en un celular real.
- Hallazgo corregido: si se tocaba "Entrar" antes de que cargara la página, la contraseña podía quedar en la dirección.
