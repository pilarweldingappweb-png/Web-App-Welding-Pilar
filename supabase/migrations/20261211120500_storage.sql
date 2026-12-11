-- Fase 1 · Storage (§7): buckets privados (y logos público), ≤ 10 MB, PDF e imágenes.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('firmas', 'firmas', false, 10485760, array['image/png', 'image/jpeg', 'image/webp']),
  ('remitos', 'remitos', false, 10485760, array['application/pdf']),
  ('facturas', 'facturas', false, 10485760,
    array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('comprobantes', 'comprobantes', false, 10485760,
    array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('certificados', 'certificados', false, 10485760,
    array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('logos', 'logos', true, 10485760, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Dueño: todo en todos los buckets de la app.
create policy wp_duenio_todo on storage.objects for all to authenticated
  using (
    bucket_id in ('firmas', 'remitos', 'facturas', 'comprobantes', 'certificados', 'logos')
    and public.es_duenio()
  )
  with check (
    bucket_id in ('firmas', 'remitos', 'facturas', 'comprobantes', 'certificados', 'logos')
    and public.es_duenio()
  );

-- Empleado: sube firmas y comprobantes (no los lista ni los baja), y ve las firmas que subió.
create policy wp_empleado_sube on storage.objects for insert to authenticated
  with check (bucket_id in ('firmas', 'comprobantes') and public.es_empleado_activo());

create policy wp_empleado_ve_sus_firmas on storage.objects for select to authenticated
  using (bucket_id = 'firmas' and public.es_empleado_activo() and owner_id = auth.uid()::text);
