-- Registro de errores de la app (Tarea 1 · revisión de entrega): para encontrar los que pasan solo a veces.
-- Insertan los usuarios logueados (solo con su propio id); lee solo el dueño. Nadie modifica ni borra desde el cliente.

create table public.errores_app (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  usuario_id uuid default auth.uid() references auth.users (id) on delete set null,
  ruta text not null check (char_length(ruta) <= 512),
  mensaje text not null check (char_length(mensaje) <= 4096),
  stack text check (char_length(stack) <= 4096),
  user_agent text check (char_length(user_agent) <= 512)
);

create index errores_app_created_at on public.errores_app (created_at desc);

alter table public.errores_app enable row level security;

revoke all on public.errores_app from anon, authenticated;
grant insert (ruta, mensaje, stack, user_agent), select on public.errores_app to authenticated;

create policy errores_app_insertar on public.errores_app
  for insert to authenticated
  with check (usuario_id = auth.uid() and public.es_usuario_activo());

create policy errores_app_leer on public.errores_app
  for select to authenticated
  using (public.es_duenio());
