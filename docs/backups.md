# Copias de seguridad

El plan gratis de Supabase no guarda copias. Las hace GitHub una vez por semana.

## Qué se guarda

La acción **Copia de seguridad** (`.github/workflows/backup.yml`) corre todos los lunes a las 03:00. También se puede correr a mano: GitHub › Actions › Copia de seguridad › Run workflow. Guarda tres cosas:

- `base.dump`: la base completa (datos, usuarios y Storage), en formato de `pg_restore`.
- `esquema-public.sql`: la estructura, legible.
- `storage/`: todos los archivos de los buckets (firmas, remitos, facturas, comprobantes, certificados y logos).

Cada copia queda 90 días como artefacto privado del repositorio: Actions › la corrida › Artifacts.

## Configurar (una vez)

En GitHub › Settings › Secrets and variables › Actions, cargá estos secretos:

| Secreto | De dónde sale |
| --- | --- |
| `SUPABASE_DB_URL` | Supabase › Project Settings › Database › Connection string (modo **Session**, con la contraseña de la base) |
| `SUPABASE_URL` | `https://<proyecto>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase › Project Settings › API Keys › secret |

## Restaurar (prueba 10.9)

Probalo en un proyecto de Supabase de prueba antes de necesitarlo de verdad.

1. Bajá el artefacto de la copia y descomprimilo.
2. Creá un proyecto nuevo en Supabase y aplicale las migraciones: `npx supabase link --project-ref <nuevo>` y `pnpm db:push --yes`.
3. Cargá los datos, sin pisar la estructura:

   ```sh
   pg_restore --data-only --disable-triggers --no-owner \
     --schema=public --schema=auth \
     -d "<SUPABASE_DB_URL del proyecto nuevo>" base.dump
   ```

4. Subí los archivos:

   ```sh
   SUPABASE_URL=https://<nuevo>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<secret del nuevo> \
     node scripts/backup-storage.mjs --restaurar storage
   ```

5. Revisá: entrá con el usuario del dueño, abrí un remito viejo (PDF y firma), una factura y la hoja de vida de un tubo.

Si se restaura sobre el proyecto de siempre, primero hay que vaciarlo (`supabase/limpiar-datos-prueba.sql` borra los datos; los usuarios reales se borran desde Authentication).

## Base despierta

Supabase pausa el proyecto gratis después de 7 días sin uso. Vercel llama todos los días a `/api/salud` (`vercel.json`), que hace una consulta mínima. Necesita la variable `CRON_SECRET` en Vercel (cualquier texto largo al azar). Para revisarlo (prueba 10.8): Vercel › el proyecto › Settings › Cron Jobs › View logs.
