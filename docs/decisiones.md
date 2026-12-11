# Decisiones y dudas resueltas

## 2026-12-11 · Base de datos sin Docker

- No se usa Docker ni Supabase local.
- Hasta la entrega hay **un solo proyecto Supabase en la nube** (el de producción, todavía sin datos reales) para desarrollo y tests.
- CLI siempre con `npx supabase` (no se instala global).
- Migraciones con `npx supabase db push`; tipos con `npx supabase gen types --linked`.
- Usuarios y datos de prueba se borran con `supabase/limpiar-datos-prueba.sql` antes de cargar los datos reales.
- Las claves llegan en `.env.local` al empezar la Fase 1 (nunca al repo).

## 2026-12-11 · Alquiler: fechas y precio

- **Fecha de negocio** de entregas y retiros = `movimientos.ocurrido_en` convertido a hora de Argentina (`America/Argentina/Buenos_Aires`). Una entrega a las 23:50 cuenta ese día.
- **Si el día en que se cumple un mes coincide con el retiro, se cobra** (`entrega + 30·k <= retiro`).
- **Precio** de cada mes = el vigente el día en que se cumple ese mes (precio propio del cliente si lo tiene, si no la tarifa `alquiler_mes` vigente ese día).
- Los "45 días" de Cervecería Sur en el seed eran un error: no significan nada.

## 2026-12-11 · Framework

- Next.js en su última versión estable (16), en lugar del 15 que dice §3. Compatibilidad de las librerías verificada al arrancar la Fase 0.

## 2026-12-11 · Repositorio

- `origin` = https://github.com/pilarweldingappweb-png/Web-App-Welding-Pilar (rama `main`).

## 2026-12-11 · Fase 0

- **PWA con `@serwist/turbopack`** (Next 16 compila con Turbopack; `@serwist/next` es solo para webpack). El service worker se sirve en `/serwist/sw.js`.
- **El service worker cachea solo el shell**: `/_next/static/` y `/marca/`. Páginas, datos, Supabase y remitos van siempre a la red (§3).
- **Pantalla `/sin-conexion`**: la muestra el service worker si no hay señal al abrir una pantalla. Usa el texto de §11. No guarda ni sincroniza nada (el trabajo sin conexión está fuera de alcance, §2).
- **`/dev/ui`** se ve en local y en los deploys de preview; con `VERCEL_ENV=production` devuelve 404.
- **Letra grande**: todas las medidas van en `rem` y `html[data-letra="grande"]` sube la base a 115 %. Se guarda en `localStorage` (`wp-letra`) y un script en el `<head>` la aplica antes de pintar.
- **Fuentes** con `next/font/google` (Atkinson Hyperlegible Next y Mono vienen en Next 16), sin fallback ajustado porque Next no tiene sus medidas.
- **Mapa**: colores de los puntos como la maqueta (círculo verde = sin alquiler, cuadrado rojo = paga alquiler, rombo ámbar = prueba por vencer) y tiles de `tile.openstreetmap.org`.
- **Dibujo del tubo** neutro (gris y crema): el color no indica el gas (§1).
- **Contador del menú Avisos** a 14 px (el mínimo de §5.2), no más chico.
- **Botón `peligro`**: variante extra de `Button`, solo para confirmar acciones destructivas en `ConfirmDialog` (§11).

## Pendiente para la Fase 1

- Next 16 renombró `middleware` a **`proxy`** (`proxy.ts`): las redirecciones de §7 van ahí.
- Revisar `cacheComponents` (activo por defecto en Next 16) antes de leer sesión y datos: con esa opción los datos son dinámicos por defecto y las lecturas de cookies tienen que ir dentro de `<Suspense>`.
- La maqueta trae capturas repetidas (por ejemplo `04-clientes-alquiler-00`, `06-ruta-00` y `08-camion-00` son la misma imagen del Inicio). No falta nada para la Fase 0.
