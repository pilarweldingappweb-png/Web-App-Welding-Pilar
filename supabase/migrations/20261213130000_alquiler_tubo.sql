-- Alquiler cobrado de un tubo en un año (hoja de vida, §9.10). Solo dueño (lo valida cargos_alquiler).
create function public.alquiler_tubo_anio(p_tubo uuid, p_anio int)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(c.importe), 0)
  from generate_series(1, 12) as m
  cross join lateral public.cargos_alquiler(p_anio, m) c
  where c.tubo_id = p_tubo
$$;

revoke all on function public.alquiler_tubo_anio(uuid, int) from public, anon;
grant execute on function public.alquiler_tubo_anio(uuid, int) to authenticated, service_role;
