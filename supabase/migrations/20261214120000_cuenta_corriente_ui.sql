-- Fase 5 · Nombre del dueño para el aviso "Lo confirma [dueño]" del empleado (§9.13).
create function public.nombre_duenio()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.es_usuario_activo() then
    (select p.nombre from public.profiles p where p.rol = 'duenio' and p.activo order by p.created_at limit 1)
  end
$$;

revoke all on function public.nombre_duenio() from public, anon;
grant execute on function public.nombre_duenio() to authenticated, service_role;
