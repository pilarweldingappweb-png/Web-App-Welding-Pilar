# Welding Pilar · Sistema de tubos y cobranzas

La especificación completa está en docs/PROMPT.md. Releé la sección que corresponda antes de empezar cada fase.

## Reglas de trabajo (§0, resumidas)

- Prioridad: que un hombre grande, poco acostumbrado a la tecnología, la use sin ayuda, al sol y con una mano.
- No inventar alcance. Lo que no está en el documento se pregunta. Lo marcado `[CONFIRMAR]` se implementa como dice, configurable, y se anota en docs/decisiones.md.
- Mobile-first: diseñar a 390×844; probar también a 320 y 1440 px.
- Lógica sensible en la base (funciones de Postgres + RLS). La UI nunca es la única barrera.
- Textos en castellano rioplatense con voseo. Términos fijos: tubo, galpón, recorrido, remito, cuenta corriente, mes de alquiler, acarreo, prueba hidráulica, recarga. Prohibido: "flota", inglés, jerga técnica en errores.
- Commits chicos por funcionalidad, mensaje en castellano. Tests en verde antes de pasar de fase.
- TypeScript estricto, sin `any`. zod en cada entrada.
- Nada pago: Supabase plan gratis + Vercel.

## Stack (§3)

Next.js 15 (App Router) + TypeScript · Tailwind CSS v4 (solo tokens en `@theme`) · Supabase (Postgres, Auth, Storage, RLS; migraciones en `supabase/migrations`) · `@supabase/ssr` + `@supabase/supabase-js` (tipos con `supabase gen types`) · react-hook-form + zod · barcode-detector (ponyfill zxing-wasm) · signature_pad · pdf-lib (Route Handler) · browser-image-compression · leaflet directo (sin react-leaflet, ver decisiones 2026-12-12) + OSM · exceljs · date-fns + date-fns-tz (`America/Argentina/Buenos_Aires`, locale `es`) · libphonenumber-js · @serwist/next (solo shell) · Vitest + Playwright (390×844 y 1440×900) + tests RLS · Vercel.

## Orden de fases (§14)

0. Base: proyecto, tokens, fuentes, `components/ui` + `/dev/ui`, layouts celu y compu, PWA.
1. Datos y acceso: migraciones, RLS, funciones base, seed, login + clave, roles, middleware.
2. Escaneo y movimientos: escanear, censo, acción, cliente + GPS, visita, firma, remito PDF, link público, WhatsApp.
3. Tubos y operación: hoja de vida, tandas, camión, baja.
4. Alquiler y acarreo: estadías, tarifas, `cargos_alquiler`, `cargos_acarreo`, cobro del mes, Excel.
5. Cuenta corriente: facturas, pagos, FIFO, a confirmar, deudores, recordatorio.
6. Avisos e inicio: `v_avisos`, recorrido, mapa, inicio dueño y empleado.
7. Compu y configuración.
8. Pulido y entrega: desbordes, axe, letra grande, keep-alive, backups, manual.

Al cerrar cada fase: tests en verde, deploy de preview y lista de pruebas que ya pasan.

## Base de datos

Sin Docker. Un solo proyecto Supabase en la nube (producción, sin datos reales hasta la entrega) para desarrollo y tests. CLI: `npx supabase`. Todo dato o usuario de prueba tiene que poder borrarse con `supabase/limpiar-datos-prueba.sql`.

Decisiones y dudas resueltas: docs/decisiones.md.

## Auditorías

Skills: `web-design-guidelines` (vercel-labs/agent-skills, en `.claude/skills`) y el plugin `accesslint@accesslint` (AccessLint/skills).

- El sistema de diseño de docs/PROMPT.md §5 manda: colores, tipografías, botones y componentes NO se cambian. Si una skill sugiere otro color, otra fuente u otro estilo, va a "NECESITO DE VOS" y no se aplica.
- Se corrige sin preguntar:
  - contraste insuficiente, ajustando el tono dentro de la misma paleta;
  - áreas de toque menores a 44 px;
  - textos menores a 14 px;
  - falta de aria-label, alt o labels de formulario;
  - orden de foco y foco visible;
  - roles y estados (aria-expanded, aria-current);
  - mensajes de error asociados al campo;
  - movimiento sin prefers-reduced-motion.
- Las auditorías en vivo corren contra el servidor local o un deploy de preview, NUNCA contra producción.
