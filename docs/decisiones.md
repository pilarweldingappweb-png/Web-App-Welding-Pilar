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
