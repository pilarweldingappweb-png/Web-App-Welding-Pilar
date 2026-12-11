-- Fase 3 · Tubos y operación: tandas, camión y prueba hidráulica (§8.1, §9.10, §9.14, §9.17).

-- ─── Tandas ──────────────────────────────────────────────────────────────────
-- La tanda se cierra sola cuando volvieron todos sus tubos (prueba 4.7). Si falta uno, queda abierta (4.8).
create function public.cerrar_tanda_completa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.tandas t set cerrada = true
    where t.id = new.tanda_id
      and not t.cerrada
      and not exists (select 1 from public.tanda_items ti where ti.tanda_id = t.id and ti.volvio_en is null);
  return new;
end;
$$;

create trigger tanda_items_cierra_tanda
  after update of volvio_en on public.tanda_items
  for each row when (new.volvio_en is not null)
  execute function public.cerrar_tanda_completa();

-- Arma una tanda nueva (dueño). Los tubos se suman después con registrar_movimiento(p_tanda).
create function public.armar_tanda(
  p_tipo public.tipo_tanda,
  p_destino text default null,
  p_vuelta_estimada date default null
)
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
  if p_vuelta_estimada is not null and p_vuelta_estimada < public.hoy_ar() then
    raise exception 'fecha_invalida' using detail = 'La vuelta estimada no puede ser antes de hoy.';
  end if;
  insert into public.tandas (tipo, destino, vuelta_estimada)
    values (p_tipo, nullif(trim(p_destino), ''), p_vuelta_estimada)
    returning id into v_id;
  return v_id;
end;
$$;

-- ─── Camión ──────────────────────────────────────────────────────────────────
-- Tubos arriba del camión que subió este usuario: llenos (cargados) y vacíos (retirados).
create function public.tubos_en_camion(p_usuario uuid)
returns table (tubo_id uuid, codigo text, gas text, capacidad text, lleno boolean, cliente text, subio_en timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.codigo, g.nombre, t.capacidad, (m.tipo <> 'retiro'), c.nombre, m.ocurrido_en
  from public.tubos t
  join public.tipos_gas g on g.id = t.gas_id
  join lateral (
    select mm.tipo, mm.usuario_id, mm.cliente_id, mm.ocurrido_en
    from public.movimientos mm
    where mm.tubo_id = t.id
    order by mm.ocurrido_en desc, mm.created_at desc
    limit 1
  ) m on true
  left join public.clientes c on c.id = m.cliente_id and m.tipo = 'retiro'
  where t.estado = 'camion' and m.usuario_id = p_usuario
  order by m.ocurrido_en
$$;

-- Pantalla "Tu camión" (§9.14) del usuario que la pide.
create function public.estado_camion()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_hoy date := public.hoy_ar();
begin
  if not public.es_usuario_activo() then
    raise exception 'sin_permiso';
  end if;
  return jsonb_build_object(
    'jornada', (select jsonb_build_object('id', j.id, 'fecha', j.fecha)
                from public.jornadas_camion j
                where j.usuario_id = v_uid and not j.cerrada
                order by j.fecha desc limit 1),
    'arriba', coalesce((select jsonb_agg(to_jsonb(x)) from public.tubos_en_camion(v_uid) x), '[]'::jsonb),
    'salio_con', (select count(*) from public.movimientos m
                  where m.usuario_id = v_uid and m.tipo = 'carga_camion'
                    and public.fecha_ar(m.ocurrido_en) = v_hoy),
    'hoy', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', m.id, 'tipo', m.tipo, 'codigo', t.codigo, 'gas', g.nombre,
               'cliente', c.nombre, 'ocurrido_en', m.ocurrido_en)
             order by m.ocurrido_en desc)
      from public.movimientos m
      join public.tubos t on t.id = m.tubo_id
      join public.tipos_gas g on g.id = t.gas_id
      left join public.clientes c on c.id = m.cliente_id
      where m.usuario_id = v_uid and public.fecha_ar(m.ocurrido_en) = v_hoy
        and m.tipo in ('carga_camion', 'descarga_camion', 'entrega', 'retiro')
    ), '[]'::jsonb)
  );
end;
$$;

-- Cierra el día (§9.14): lo que sigue arriba sin bajar queda como faltante (prueba 4.14).
-- Lo que se bajó ya se registró escaneando (descarga_camion).
create function public.cerrar_jornada()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_faltantes jsonb;
  v_jornada uuid;
begin
  if not public.es_usuario_activo() then
    raise exception 'sin_permiso';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'tubo_id', x.tubo_id, 'codigo', x.codigo, 'gas', x.gas, 'lleno', x.lleno)), '[]'::jsonb)
    into v_faltantes
    from public.tubos_en_camion(v_uid) x;

  select id into v_jornada from public.jornadas_camion
    where usuario_id = v_uid and not cerrada
    order by fecha desc limit 1;
  if v_jornada is null then
    -- Sin jornada abierta pero con tubos arriba: se deja constancia igual.
    if jsonb_array_length(v_faltantes) = 0 then
      return jsonb_build_object('jornada_id', null, 'faltantes', v_faltantes);
    end if;
    insert into public.jornadas_camion (usuario_id, fecha, cerrada, faltantes)
      values (v_uid, public.hoy_ar(), true, v_faltantes)
      returning id into v_jornada;
  else
    update public.jornadas_camion
      set cerrada = true,
          faltantes = case when jsonb_array_length(v_faltantes) > 0 then v_faltantes end
      where usuario_id = v_uid and not cerrada;
  end if;
  return jsonb_build_object('jornada_id', v_jornada, 'faltantes', v_faltantes);
end;
$$;

-- ─── Prueba hidráulica ───────────────────────────────────────────────────────
-- Corregir la fecha de la última prueba (prueba 4.4): queda en auditoría quién la cambió.
create function public.actualizar_ph(p_tubo uuid, p_fecha date, p_motivo text default null)
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_vence date;
begin
  if not public.es_duenio() then
    raise exception 'sin_permiso';
  end if;
  if p_fecha is null or p_fecha > public.hoy_ar() then
    raise exception 'fecha_invalida' using detail = 'La fecha de la prueba no puede ser futura.';
  end if;
  perform set_config('app.motivo', coalesce(nullif(trim(p_motivo), ''), 'Cambio de la fecha de prueba hidráulica'), true);
  update public.tubos set ph_ultima = p_fecha where id = p_tubo returning ph_vence into v_vence;
  if not found then
    raise exception 'no_existe';
  end if;
  return v_vence;
end;
$$;

revoke all on function public.cerrar_tanda_completa(), public.armar_tanda(public.tipo_tanda, text, date),
  public.tubos_en_camion(uuid), public.estado_camion(), public.cerrar_jornada(),
  public.actualizar_ph(uuid, date, text)
  from public, anon;
grant execute on function public.armar_tanda(public.tipo_tanda, text, date), public.estado_camion(),
  public.cerrar_jornada(), public.actualizar_ph(uuid, date, text)
  to authenticated, service_role;
grant execute on function public.tubos_en_camion(uuid) to service_role;
