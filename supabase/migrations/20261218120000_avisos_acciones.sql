-- Revisión de QA del 13/12 (segunda tanda): avisos que se pueden posponer, avisos de clientes que ya
-- están en el recorrido, tubos en prueba que dejan de avisarse, "Llevar llenos" que no pide más de los
-- que hay y tandas vacías que se pueden borrar.

-- ─── Avisos pospuestos ───────────────────────────────────────────────────────
-- "Posponer 7 días": hasta = hoy + 7. "Ya lo sé": hasta = null, vale mientras el tubo siga en la
-- misma estadía (desde); si se lo retiran y vuelve a quedar parado, el aviso vuelve a salir.
create table public.avisos_pospuestos (
  tipo text not null check (tipo in ('parado')),
  tubo_id uuid not null references public.tubos (id) on delete cascade,
  hasta date,
  desde date not null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  primary key (tipo, tubo_id)
);
alter table public.avisos_pospuestos enable row level security;
create policy duenio_todo on public.avisos_pospuestos for all to authenticated
  using (public.es_duenio()) with check (public.es_duenio());
revoke all on public.avisos_pospuestos from anon;

create function public.posponer_aviso(p_tubo uuid, p_dias int default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_desde date;
begin
  if not public.es_duenio() then
    raise exception 'sin_permiso';
  end if;
  if p_dias is not null and (p_dias < 1 or p_dias > 365) then
    raise exception 'dato_invalido';
  end if;
  select e.desde into v_desde from public.estadias e where e.tubo_id = p_tubo and e.hasta is null;
  if v_desde is null then
    raise exception 'no_existe';
  end if;
  insert into public.avisos_pospuestos (tipo, tubo_id, hasta, desde)
    values ('parado', p_tubo, case when p_dias is null then null else public.hoy_ar() + p_dias end, v_desde)
    on conflict (tipo, tubo_id) do update
      set hasta = excluded.hasta, desde = excluded.desde, created_at = now(), created_by = auth.uid();
end;
$$;

revoke all on function public.posponer_aviso(uuid, int) from public, anon;
grant execute on function public.posponer_aviso(uuid, int) to authenticated, service_role;

-- ─── Avisos ──────────────────────────────────────────────────────────────────
-- Igual que antes, más:
--  · en_recorrido: el cliente ya tiene una parada hoy (se muestra, pero no suma al contador);
--  · las pruebas de tubos que ya están en prueba hidráulica no se avisan (ya se mandaron);
--  · los tubos parados pospuestos no se avisan.
drop view public.v_avisos;
drop function public.avisos();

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
  detalle text,
  en_recorrido boolean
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
  yo as (select public.es_duenio() as duenio, public.es_usuario_activo() as activo),
  recorrido as (select distinct p.cliente_id from public.paradas p where p.fecha = public.hoy_ar() and p.cliente_id is not null),
  base as (
    -- Prueba vencida (ambos).
    select 'ph_vencida' as tipo, t.id as tubo_id, t.codigo, c.id as cliente_id, c.nombre as cliente,
           c.telefono_e164 as telefono, t.ph_vence as fecha,
           public.hoy_ar() - t.ph_vence as dias, null::numeric as monto, null::uuid as ref_id, t.estado::text as detalle
    from public.tubos t
    left join public.clientes c on c.id = t.cliente_id
    cross join yo
    where yo.activo and t.estado not in ('baja', 'prueba') and t.ph_vence < public.hoy_ar()

    union all
    -- Prueba por vencer.
    select 'ph_por_vencer', t.id, t.codigo, c.id, c.nombre, c.telefono_e164, t.ph_vence,
           t.ph_vence - public.hoy_ar(), null, null, t.estado::text
    from public.tubos t
    left join public.clientes c on c.id = t.cliente_id
    cross join cfg cross join yo
    where yo.duenio and t.estado not in ('baja', 'prueba')
      and t.ph_vence >= public.hoy_ar() and t.ph_vence <= public.hoy_ar() + cfg.ph_dias

    union all
    -- Tubo parado en un cliente (salvo que lo hayan pospuesto).
    select 'parado', t.id, t.codigo, c.id, c.nombre, c.telefono_e164, e.desde,
           public.hoy_ar() - e.desde, null, null, case when c.paga_alquiler then 'paga' else 'no_paga' end
    from public.estadias e
    join public.tubos t on t.id = e.tubo_id
    join public.clientes c on c.id = e.cliente_id
    cross join cfg cross join yo
    where yo.duenio and e.hasta is null and public.hoy_ar() - e.desde > cfg.parado
      and not exists (
        select 1 from public.avisos_pospuestos ap
        where ap.tipo = 'parado' and ap.tubo_id = t.id and ap.desde = e.desde
          and (ap.hasta is null or ap.hasta > public.hoy_ar())
      )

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
  )
  select b.tipo, b.tubo_id, b.codigo, b.cliente_id, b.cliente, b.telefono, b.fecha, b.dias, b.monto,
         b.ref_id, b.detalle,
         -- Solo cuenta para el tubo parado: ya se va a pasar a buscarlo.
         (b.tipo = 'parado' and exists (select 1 from recorrido r where r.cliente_id = b.cliente_id))
  from base b
$$;

revoke all on function public.avisos() from public, anon;
grant execute on function public.avisos() to authenticated, service_role;

create view public.v_avisos as select * from public.avisos();
revoke all on public.v_avisos from public, anon;
grant select on public.v_avisos to authenticated;

-- ─── "Llevar llenos": como mucho los llenos que hay para entregar ────────────
-- Llenos en el galpón con la prueba al día, más los que van arriba del camión.
create function public.validar_pedido_entrega()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hay int;
begin
  if new.tipo <> 'entrega' or new.hecho then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.cantidad = old.cantidad and new.tipo = old.tipo and new.cliente_id = old.cliente_id then
    return new;
  end if;
  select count(*) into v_hay from public.tubos
    where (estado = 'galpon_lleno' and (ph_vence is null or ph_vence >= public.hoy_ar()))
       or estado = 'camion';
  if v_hay = 0 then
    raise exception 'entrega_sin_llenos';
  end if;
  if new.cantidad > v_hay then
    raise exception 'entrega_mas_que_llenos';
  end if;
  return new;
end;
$$;

create trigger pedidos_entrega_valida
  before insert or update of cantidad, tipo, cliente_id, hecho on public.pedidos
  for each row execute function public.validar_pedido_entrega();

revoke all on function public.validar_pedido_entrega() from public, anon, authenticated;

-- Cuántos llenos se pueden llevar (para el formulario de "Agregar parada").
create function public.llenos_para_entregar()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.es_usuario_activo() then (
    select count(*)::int from public.tubos
    where (estado = 'galpon_lleno' and (ph_vence is null or ph_vence >= public.hoy_ar()))
       or estado = 'camion'
  ) else 0 end
$$;

revoke all on function public.llenos_para_entregar() from public, anon;
grant execute on function public.llenos_para_entregar() to authenticated, service_role;

-- ─── Tandas vacías ───────────────────────────────────────────────────────────
-- Una tanda armada a la que nunca se le sumó un tubo se puede borrar.
create function public.borrar_tanda_vacia(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_duenio() then
    raise exception 'sin_permiso';
  end if;
  if not exists (select 1 from public.tandas where id = p_id) then
    raise exception 'no_existe';
  end if;
  if exists (select 1 from public.tanda_items where tanda_id = p_id)
     or exists (select 1 from public.movimientos where tanda_id = p_id) then
    raise exception 'tanda_con_tubos';
  end if;
  delete from public.tandas where id = p_id;
end;
$$;

revoke all on function public.borrar_tanda_vacia(uuid) from public, anon;
grant execute on function public.borrar_tanda_vacia(uuid) to authenticated, service_role;
