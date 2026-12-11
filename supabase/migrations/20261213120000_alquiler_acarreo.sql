-- Fase 4 · Alquiler y acarreo (§8.2, §8.9).

-- Precio vigente un día: la fila más reciente con vigente_desde <= día; la de ese gas (y capacidad)
-- gana sobre la general.
create function public.precio_vigente(p_concepto text, p_dia date, p_gas uuid default null, p_capacidad text default null)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select t.precio
  from public.tarifas t
  where t.concepto = p_concepto
    and t.vigente_desde <= p_dia
    and (t.gas_id is null or t.gas_id = p_gas)
    and (t.capacidad is null or t.capacidad = p_capacidad)
  order by (t.gas_id is not null) desc, (t.capacidad is not null) desc, t.vigente_desde desc, t.created_at desc
  limit 1
$$;

-- Condición de alquiler del cliente vigente un día (según clientes_alquiler_hist).
create function public.condicion_cliente(p_cliente uuid, p_dia date)
returns table (paga boolean, propio numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select h.paga_alquiler, h.alquiler_mes_propio
  from public.clientes_alquiler_hist h
  where h.cliente_id = p_cliente and h.desde <= p_dia
  order by h.desde desc, h.created_at desc
  limit 1
$$;

-- Meses de alquiler que se cumplen en el mes consultado (§8.2). El mes k de una estadía se cumple
-- en desde + periodo·k y cuenta si el tubo seguía en el cliente ese día (y, si sigue, hasta p_hoy).
-- Meses sin cargo: el mayor entre el que se copió a la estadía y el de la configuración actual.
create function public.cargos_alquiler(p_anio int, p_mes int, p_hoy date default null)
returns table (
  estadia_id uuid, tubo_id uuid, codigo text, gas text, cliente_id uuid, cliente text,
  desde date, hasta date, mes_numero int, cumplido date, dias int, precio numeric, importe numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ini date;
  v_fin date;
  v_hoy date := coalesce(p_hoy, public.hoy_ar());
  v_per int;
  v_sc int;
begin
  if not public.es_duenio() and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'sin_permiso';
  end if;
  v_ini := make_date(p_anio, p_mes, 1);
  v_fin := (v_ini + interval '1 month')::date - 1;
  select periodo_alquiler_dias, periodos_sin_cargo into v_per, v_sc from public.negocio_config where id = 1;

  return query
  select e.id, t.id, t.codigo, g.nombre, c.id, c.nombre, e.desde, e.hasta, k,
         (e.desde + v_per * k), v_per * k,
         coalesce(cond.propio, public.precio_vigente('alquiler_mes', e.desde + v_per * k, t.gas_id, t.capacidad)),
         coalesce(cond.propio, public.precio_vigente('alquiler_mes', e.desde + v_per * k, t.gas_id, t.capacidad))
  from public.estadias e
  join public.tubos t on t.id = e.tubo_id
  join public.tipos_gas g on g.id = t.gas_id
  join public.clientes c on c.id = e.cliente_id
  cross join lateral generate_series(
    1, greatest(0, (least(v_fin, coalesce(e.hasta, v_hoy), v_hoy) - e.desde) / v_per)
  ) as k
  cross join lateral public.condicion_cliente(e.cliente_id, e.desde + v_per * k) cond
  where e.desde <= v_fin
    and (e.hasta is null or e.hasta >= v_ini)
    and e.desde + v_per * k between v_ini and v_fin
    and k > greatest(e.periodos_sin_cargo, v_sc)
    and cond.paga
  order by c.nombre, t.codigo, k;
end;
$$;

-- Un acarreo por cada entrega del mes, al precio vigente el día de la entrega (§8.2).
create function public.cargos_acarreo(p_anio int, p_mes int)
returns table (
  movimiento_id uuid, tubo_id uuid, codigo text, gas text, cliente_id uuid, cliente text,
  fecha date, remito_numero bigint, precio numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ini date := make_date(p_anio, p_mes, 1);
  v_fin date := (make_date(p_anio, p_mes, 1) + interval '1 month')::date - 1;
begin
  if not public.es_duenio() and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'sin_permiso';
  end if;
  return query
  select m.id, t.id, t.codigo, g.nombre, c.id, c.nombre, public.fecha_ar(m.ocurrido_en), r.numero,
         public.precio_vigente('acarreo', public.fecha_ar(m.ocurrido_en), t.gas_id, t.capacidad)
  from public.movimientos m
  join public.tubos t on t.id = m.tubo_id
  join public.tipos_gas g on g.id = t.gas_id
  join public.clientes c on c.id = m.cliente_id
  left join public.remitos r on r.visita_id = m.visita_id
  where m.tipo = 'entrega'
    and public.fecha_ar(m.ocurrido_en) between v_ini and v_fin
  order by c.nombre, m.ocurrido_en;
end;
$$;

-- Cobro del mes (§8.9): acarreos + alquiler por cliente, con detalle. Facturado = hay una factura
-- del cliente con período 'AAAA-MM'.
create function public.cobro_mes(p_anio int, p_mes int, p_hoy date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_periodo text := to_char(make_date(p_anio, p_mes, 1), 'YYYY-MM');
  v_res jsonb;
begin
  if not public.es_duenio() and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'sin_permiso';
  end if;
  with acarreo as (select * from public.cargos_acarreo(p_anio, p_mes)),
       alquiler as (select * from public.cargos_alquiler(p_anio, p_mes, p_hoy)),
       clientes_mes as (
         select cliente_id from acarreo union select cliente_id from alquiler
       ),
       por_cliente as (
         select c.id, c.nombre, c.paga_alquiler,
           coalesce((select jsonb_agg(jsonb_build_object(
               'movimiento_id', a.movimiento_id, 'codigo', a.codigo, 'gas', a.gas, 'fecha', a.fecha,
               'remito', a.remito_numero, 'precio', a.precio) order by a.fecha, a.codigo)
             from acarreo a where a.cliente_id = c.id), '[]'::jsonb) as acarreos,
           coalesce((select jsonb_agg(jsonb_build_object(
               'estadia_id', l.estadia_id, 'codigo', l.codigo, 'gas', l.gas, 'desde', l.desde, 'hasta', l.hasta,
               'mes_numero', l.mes_numero, 'cumplido', l.cumplido, 'dias', l.dias, 'precio', l.precio,
               'importe', l.importe) order by l.codigo, l.mes_numero)
             from alquiler l where l.cliente_id = c.id), '[]'::jsonb) as alquileres,
           coalesce((select sum(a.precio) from acarreo a where a.cliente_id = c.id), 0) as importe_acarreo,
           coalesce((select sum(l.importe) from alquiler l where l.cliente_id = c.id), 0) as importe_alquiler,
           exists (select 1 from public.facturas f where f.cliente_id = c.id and f.periodo = v_periodo) as facturado
         from public.clientes c
         where c.id in (select cliente_id from clientes_mes)
       )
  select jsonb_build_object(
    'periodo', v_periodo,
    'total', coalesce(sum(importe_acarreo + importe_alquiler), 0),
    'total_acarreo', coalesce(sum(importe_acarreo), 0),
    'total_alquiler', coalesce(sum(importe_alquiler), 0),
    'tubos_entregados', coalesce(sum(jsonb_array_length(acarreos)), 0),
    'meses_alquiler', coalesce(sum(jsonb_array_length(alquileres)), 0),
    'clientes_facturados', count(*) filter (where facturado),
    'clientes', coalesce(jsonb_agg(jsonb_build_object(
        'cliente_id', id, 'nombre', nombre, 'paga_alquiler', paga_alquiler,
        'importe_acarreo', importe_acarreo, 'importe_alquiler', importe_alquiler,
        'total', importe_acarreo + importe_alquiler, 'facturado', facturado,
        'acarreos', acarreos, 'alquileres', alquileres)
      order by importe_acarreo + importe_alquiler desc, nombre), '[]'::jsonb)
  ) into v_res
  from por_cliente;
  return v_res;
end;
$$;

revoke all on function public.precio_vigente(text, date, uuid, text), public.condicion_cliente(uuid, date),
  public.cargos_alquiler(int, int, date), public.cargos_acarreo(int, int), public.cobro_mes(int, int, date)
  from public, anon;
grant execute on function public.precio_vigente(text, date, uuid, text), public.condicion_cliente(uuid, date)
  to service_role;
grant execute on function public.cargos_alquiler(int, int, date), public.cargos_acarreo(int, int),
  public.cobro_mes(int, int, date)
  to authenticated, service_role;
