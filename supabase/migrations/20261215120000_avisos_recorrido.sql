-- Fase 6 · Avisos (§8.4), recorrido del día y mapa (§9.15, §9.16).

-- ─── Cuándo se cerró cada jornada del camión ─────────────────────────────────
-- Un faltante deja de avisarse cuando el tubo vuelve a moverse después del cierre (prueba 8.8).
alter table public.jornadas_camion add column cerrada_en timestamptz;
update public.jornadas_camion set cerrada_en = created_at where cerrada and cerrada_en is null;

create function public.marcar_cierre_jornada()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.cerrada and new.cerrada_en is null then
    new.cerrada_en := now();
  end if;
  return new;
end;
$$;

create trigger jornadas_camion_cierre
  before insert or update of cerrada on public.jornadas_camion
  for each row execute function public.marcar_cierre_jornada();

-- ─── Avisos ──────────────────────────────────────────────────────────────────
-- Calculados al pedirlos, sin cron. El empleado solo ve las pruebas vencidas (para no entregarlas).
create function public.avisos()
returns table (
  tipo text,
  tubo_id uuid,
  codigo text,
  cliente_id uuid,
  cliente text,
  telefono text,
  fecha date,
  dias int,
  monto numeric,
  ref_id uuid,
  detalle text
)
language sql
stable
security definer
set search_path = ''
as $$
  with cfg as (
    select coalesce(c.aviso_ph_dias, 60) as ph_dias,
           coalesce(c.umbral_parado_dias, 60) as parado,
           coalesce(c.umbral_sin_movimiento_dias, 120) as sin_mov
    from (select 1) x left join public.negocio_config c on true
    limit 1
  ),
  yo as (select public.es_duenio() as duenio, public.es_usuario_activo() as activo)
  -- Prueba vencida (ambos).
  select 'ph_vencida', t.id, t.codigo, c.id, c.nombre, c.telefono_e164, t.ph_vence,
         public.hoy_ar() - t.ph_vence, null::numeric, null::uuid, t.estado::text
  from public.tubos t
  left join public.clientes c on c.id = t.cliente_id
  cross join yo
  where yo.activo and t.estado <> 'baja' and t.ph_vence < public.hoy_ar()

  union all
  -- Prueba por vencer.
  select 'ph_por_vencer', t.id, t.codigo, c.id, c.nombre, c.telefono_e164, t.ph_vence,
         t.ph_vence - public.hoy_ar(), null, null, t.estado::text
  from public.tubos t
  left join public.clientes c on c.id = t.cliente_id
  cross join cfg cross join yo
  where yo.duenio and t.estado <> 'baja'
    and t.ph_vence >= public.hoy_ar() and t.ph_vence <= public.hoy_ar() + cfg.ph_dias

  union all
  -- Tubo parado en un cliente.
  select 'parado', t.id, t.codigo, c.id, c.nombre, c.telefono_e164, e.desde,
         public.hoy_ar() - e.desde, null, null, case when c.paga_alquiler then 'paga' else 'no_paga' end
  from public.estadias e
  join public.tubos t on t.id = e.tubo_id
  join public.clientes c on c.id = e.cliente_id
  cross join cfg cross join yo
  where yo.duenio and e.hasta is null and public.hoy_ar() - e.desde > cfg.parado

  union all
  -- ¿Dónde está este tubo? Sin movimientos hace más del umbral.
  select 'sin_movimiento', t.id, t.codigo, c.id, c.nombre, c.telefono_e164, u.ultimo::date,
         public.hoy_ar() - (u.ultimo at time zone 'America/Argentina/Buenos_Aires')::date, null, null, t.estado::text
  from public.tubos t
  left join public.clientes c on c.id = t.cliente_id
  cross join lateral (
    select coalesce(max(m.ocurrido_en), t.created_at) as ultimo
    from public.movimientos m where m.tubo_id = t.id
  ) u
  cross join cfg cross join yo
  where yo.duenio and t.estado <> 'baja'
    and public.hoy_ar() - (u.ultimo at time zone 'America/Argentina/Buenos_Aires')::date > cfg.sin_mov

  union all
  -- Tanda que no volvió completa en la fecha estimada.
  select 'tanda_incompleta', t.id, t.codigo, null, ta.destino, null, ta.vuelta_estimada,
         public.hoy_ar() - ta.vuelta_estimada, null, ta.id, ta.tipo::text
  from public.tanda_items ti
  join public.tandas ta on ta.id = ti.tanda_id
  join public.tubos t on t.id = ti.tubo_id
  cross join yo
  where yo.duenio and not ta.cerrada and ti.volvio_en is null
    and ta.vuelta_estimada is not null and ta.vuelta_estimada < public.hoy_ar()

  union all
  -- Faltante del camión, mientras el tubo no se haya vuelto a mover.
  select 'faltante_camion', t.id, t.codigo, null, p.nombre, null, j.fecha,
         public.hoy_ar() - j.fecha, null, j.id, null
  from public.jornadas_camion j
  cross join lateral jsonb_array_elements(j.faltantes) f
  join public.tubos t on t.id = (f ->> 'tubo_id')::uuid
  left join public.profiles p on p.id = j.usuario_id
  cross join yo
  where yo.duenio and j.faltantes is not null and t.estado <> 'baja'
    and not exists (
      select 1 from public.movimientos m
      where m.tubo_id = t.id and m.ocurrido_en > coalesce(j.cerrada_en, j.created_at)
    )

  union all
  -- Deuda vencida: una fila por factura vencida con saldo.
  select 'deuda_vencida', null, f.numero, c.id, c.nombre, c.telefono_e164, f.vencimiento,
         public.hoy_ar() - f.vencimiento, f.importe - coalesce(a.aplicado, 0), f.id,
         to_char(f.fecha, 'DD/MM/YYYY')
  from public.facturas f
  join public.clientes c on c.id = f.cliente_id
  left join (
    select pa.factura_id, sum(pa.importe) as aplicado
    from public.pago_aplicaciones pa
    join public.pagos p on p.id = pa.pago_id and p.estado = 'confirmado'
    group by pa.factura_id
  ) a on a.factura_id = f.id
  cross join yo
  where yo.duenio and f.vencimiento is not null and f.vencimiento < public.hoy_ar()
    and f.importe - coalesce(a.aplicado, 0) > 0

  union all
  -- Pagos que cargó el empleado y esperan confirmación.
  select 'pago_a_confirmar', null, null, c.id, c.nombre, c.telefono_e164, p.fecha,
         public.hoy_ar() - p.fecha, p.importe, p.id, p.medio::text
  from public.pagos p
  join public.clientes c on c.id = p.cliente_id
  cross join yo
  where yo.duenio and p.estado = 'a_confirmar'
$$;

revoke all on function public.avisos() from public, anon;
grant execute on function public.avisos() to authenticated, service_role;

create view public.v_avisos as select * from public.avisos();
revoke all on public.v_avisos from public, anon;
grant select on public.v_avisos to authenticated;

-- ─── Recorrido ───────────────────────────────────────────────────────────────
-- El empleado ve las paradas de hoy ("Tus entregas de hoy"); las arma el dueño.
create policy empleado_lee_hoy on public.paradas for select to authenticated
  using (public.es_empleado_activo() and fecha = public.hoy_ar());

-- Entregar o retirar en un cliente con parada de hoy la marca hecha, y cumple el pedido de ese tipo (8.13).
create function public.cumplir_parada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dia date := (new.ocurrido_en at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if new.cliente_id is null or new.tipo not in ('entrega', 'retiro') then
    return new;
  end if;
  update public.pedidos set hecho = true
    where cliente_id = new.cliente_id and not hecho and tipo = new.tipo::text and fecha <= v_dia;
  update public.paradas set hecha = true
    where cliente_id = new.cliente_id and not hecha and fecha = v_dia;
  return new;
end;
$$;

create trigger movimientos_cumplen_parada
  after insert on public.movimientos
  for each row execute function public.cumplir_parada();

-- Suma una parada al recorrido de hoy (al final). Si ya está, devuelve la existente.
create function public.sumar_parada(p_cliente uuid, p_pedido uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.es_duenio() then
    raise exception 'sin_permiso';
  end if;
  if not exists (select 1 from public.clientes where id = p_cliente) then
    raise exception 'cliente_no_existe';
  end if;
  select id into v_id from public.paradas
    where fecha = public.hoy_ar() and cliente_id = p_cliente and not hecha;
  if v_id is not null then
    if p_pedido is not null then
      update public.paradas set pedido_id = p_pedido where id = v_id and pedido_id is null;
    end if;
    return v_id;
  end if;
  insert into public.paradas (fecha, orden, cliente_id, pedido_id)
    values (public.hoy_ar(),
            coalesce((select max(orden) + 1 from public.paradas where fecha = public.hoy_ar()), 1),
            p_cliente, p_pedido)
    returning id into v_id;
  return v_id;
end;
$$;

-- Guarda el orden de las paradas de hoy (8.11).
create function public.ordenar_paradas(p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_duenio() then
    raise exception 'sin_permiso';
  end if;
  update public.paradas p set orden = o.n
    from unnest(p_ids) with ordinality as o(id, n)
    where p.id = o.id and p.fecha = public.hoy_ar();
end;
$$;

revoke all on function public.sumar_parada(uuid, uuid), public.ordenar_paradas(uuid[]) from public, anon;
grant execute on function public.sumar_parada(uuid, uuid), public.ordenar_paradas(uuid[]) to authenticated, service_role;
revoke all on function public.cumplir_parada(), public.marcar_cierre_jornada() from public, anon, authenticated;
