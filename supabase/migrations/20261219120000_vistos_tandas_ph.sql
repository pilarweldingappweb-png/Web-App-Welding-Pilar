-- Revisión de QA del 13/12 (tercera tanda):
--  · avisos vistos por usuario en la base (antes en el navegador);
--  · tandas con estado: armando → afuera → volvió; "Mandar a prueba" solo suma a una que se está armando;
--  · entregar o cargar al camión un tubo con la prueba por vencer pide confirmación (plazo nuevo en
--    Configuración: "Días antes del vencimiento para dejar de entregar", 30 por defecto);
--  · Posponer y "Ya lo sé": del dueño vale para todo el negocio; del empleado, solo para él.

-- ─── Avisos vistos (por usuario) ─────────────────────────────────────────────
-- La clave es la misma que arma la app (tipo|tubo|ref|cliente|fecha). Que el empleado vea un aviso
-- no significa que lo vio el dueño. Lo visto hace más de 90 días lo borra el cron diario (/api/salud).
create table public.avisos_vistos (
  usuario_id uuid not null references auth.users (id) on delete cascade,
  aviso_clave text not null check (char_length(aviso_clave) <= 300),
  visto_en timestamptz not null default now(),
  primary key (usuario_id, aviso_clave)
);
alter table public.avisos_vistos enable row level security;
create policy cada_uno_lo_suyo on public.avisos_vistos for all to authenticated
  using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);
revoke all on public.avisos_vistos from anon;

-- Marca como vistas las claves que se muestran (y renueva la fecha de las que siguen activas: un aviso que
-- sigue activo no llega nunca a los 90 días del borrado).
create function public.marcar_avisos_vistos(p_claves text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_usuario_activo() then
    raise exception 'sin_permiso';
  end if;
  if cardinality(p_claves) > 2000 then
    raise exception 'dato_invalido';
  end if;
  insert into public.avisos_vistos (usuario_id, aviso_clave)
    select auth.uid(), c from unnest(p_claves) c where char_length(c) between 1 and 300
    on conflict (usuario_id, aviso_clave) do update set visto_en = now();
end;
$$;

revoke all on function public.marcar_avisos_vistos(text[]) from public, anon;
grant execute on function public.marcar_avisos_vistos(text[]) to authenticated, service_role;

create index avisos_vistos_visto_en_idx on public.avisos_vistos (visto_en);

-- ─── Posponer y "Ya lo sé": del dueño, para todo el negocio; del empleado, solo para él ───
-- para_usuario null = vale para todos. El empleado nunca le esconde un aviso al dueño.
alter table public.avisos_pospuestos add column para_usuario uuid references auth.users (id) on delete cascade;
alter table public.avisos_pospuestos drop constraint avisos_pospuestos_pkey;
alter table public.avisos_pospuestos add column id uuid not null default gen_random_uuid() primary key;
create unique index avisos_pospuestos_unico on public.avisos_pospuestos
  (tipo, tubo_id, coalesce(para_usuario, '00000000-0000-0000-0000-000000000000'::uuid));

create or replace function public.posponer_aviso(p_tubo uuid, p_dias int default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_desde date;
  v_para uuid := case when public.es_duenio() then null else auth.uid() end;
begin
  if not public.es_usuario_activo() then
    raise exception 'sin_permiso';
  end if;
  if p_dias is not null and (p_dias < 1 or p_dias > 365) then
    raise exception 'dato_invalido';
  end if;
  select e.desde into v_desde from public.estadias e where e.tubo_id = p_tubo and e.hasta is null;
  if v_desde is null then
    raise exception 'no_existe';
  end if;
  insert into public.avisos_pospuestos (tipo, tubo_id, hasta, desde, para_usuario)
    values ('parado', p_tubo, case when p_dias is null then null else public.hoy_ar() + p_dias end, v_desde, v_para)
    on conflict (tipo, tubo_id, coalesce(para_usuario, '00000000-0000-0000-0000-000000000000'::uuid)) do update
      set hasta = excluded.hasta, desde = excluded.desde, created_at = now(), created_by = auth.uid();
end;
$$;

-- ─── Plazos de la prueba hidráulica ──────────────────────────────────────────
-- Días antes del vencimiento en que se deja de entregar sin confirmar (antes se usaba el mes de alquiler).
alter table public.negocio_config add column dias_ph_entrega int not null default 30
  check (dias_ph_entrega >= 0 and dias_ph_entrega <= 365);

-- Para la pantalla "¿Qué hacés?": también el empleado (que no lee la configuración) necesita los plazos.
create function public.plazos_prueba()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.es_usuario_activo() then (
    select jsonb_build_object('aviso', coalesce(c.aviso_ph_dias, 60), 'entrega', coalesce(c.dias_ph_entrega, 30))
    from (select 1) x left join public.negocio_config c on c.id = 1
  ) end
$$;

revoke all on function public.plazos_prueba() from public, anon;
grant execute on function public.plazos_prueba() to authenticated, service_role;

-- ─── Tandas con estado ───────────────────────────────────────────────────────
create type public.estado_tanda as enum ('armando', 'afuera', 'volvio');
alter table public.tandas add column estado public.estado_tanda not null default 'armando';
-- Las que ya existen: volvió si está cerrada; afuera si tenía tubos el día que figura como salida;
-- si no (estaba vacía y le sumaron tubos después), se está armando.
update public.tandas t set estado = case
  when t.cerrada then 'volvio'::public.estado_tanda
  when exists (
    select 1 from public.tanda_items ti
    where ti.tanda_id = t.id and public.fecha_ar(ti.created_at) <= t.salida
  ) then 'afuera'::public.estado_tanda
  else 'armando'::public.estado_tanda
end;

-- Al volver todos los tubos, la tanda queda "volvió" (además de cerrada).
create or replace function public.cerrar_tanda_completa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.tandas t set cerrada = true, estado = 'volvio'
    where t.id = new.tanda_id
      and not t.cerrada
      and not exists (select 1 from public.tanda_items ti where ti.tanda_id = t.id and ti.volvio_en is null);
  return new;
end;
$$;

-- "Salió la tanda": la que se estaba armando sale (hoy, o la fecha que se diga) y no acepta más tubos.
create function public.tanda_salio(p_id uuid, p_fecha date default null)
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
  if not exists (select 1 from public.tanda_items where tanda_id = p_id) then
    raise exception 'tanda_vacia';
  end if;
  if p_fecha is not null and (p_fecha > public.hoy_ar() or p_fecha < public.hoy_ar() - 60) then
    raise exception 'fecha_invalida' using detail = 'La fecha de salida tiene que ser de los últimos 60 días, hasta hoy.';
  end if;
  update public.tandas set estado = 'afuera', salida = coalesce(p_fecha, public.hoy_ar())
    where id = p_id and estado = 'armando';
end;
$$;

revoke all on function public.tanda_salio(uuid, date) from public, anon;
grant execute on function public.tanda_salio(uuid, date) to authenticated, service_role;

-- ─── Movimientos: tandas que se arman y prueba por vencer ────────────────────
create or replace function public.registrar_movimiento(
  p_tubo uuid,
  p_tipo public.tipo_movimiento,
  p_cliente uuid default null,
  p_visita uuid default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_precision double precision default null,
  p_idempotency uuid default null,
  p_confirmado bool default false,
  p_notas text default null,
  p_ph_nueva date default null,
  p_certificado_path text default null,
  p_tanda uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_duenio bool := public.es_duenio();
  v_tubo public.tubos;
  v_cfg public.negocio_config;
  v_cliente public.clientes;
  v_visita public.visitas;
  v_mov_id uuid;
  v_nuevo public.estado_tubo;
  v_cliente_mov uuid;
  v_tanda uuid := p_tanda;
  v_jornada uuid;
  v_hoy date := public.hoy_ar();
  v_ultimo public.tipo_movimiento;
  v_dias_ph int;
  v_confirmar text[] := '{}';
begin
  -- Permisos (§7): el empleado solo entrega, retira y carga o descarga el camión.
  if not public.es_usuario_activo() then
    raise exception 'sin_permiso';
  end if;
  if not v_duenio and p_tipo not in ('entrega', 'retiro', 'carga_camion', 'descarga_camion') then
    raise exception 'sin_permiso';
  end if;
  if p_tipo in ('alta', 'ajuste') then
    raise exception 'transicion_invalida' using detail = 'Ese movimiento no se registra así.';
  end if;

  -- Idempotencia (§11): el mismo pedido repetido devuelve lo que ya se hizo.
  if p_idempotency is not null then
    select id into v_mov_id from public.movimientos where idempotency_key = p_idempotency;
    if found then
      select * into v_tubo from public.tubos where id = p_tubo;
      return jsonb_build_object('movimiento_id', v_mov_id, 'estado', v_tubo.estado, 'repetido', true);
    end if;
  end if;

  select * into v_tubo from public.tubos where id = p_tubo for update;
  if not found then
    raise exception 'tubo_no_existe';
  end if;

  -- Otra llamada con la misma clave pudo terminar mientras esperábamos el bloqueo.
  if p_idempotency is not null then
    select id into v_mov_id from public.movimientos where idempotency_key = p_idempotency;
    if found then
      return jsonb_build_object('movimiento_id', v_mov_id, 'estado', v_tubo.estado, 'repetido', true);
    end if;
  end if;

  select * into v_cfg from public.negocio_config where id = 1;

  if v_tubo.estado = 'baja' then
    raise exception 'transicion_invalida' using detail = 'El tubo está dado de baja.';
  end if;

  -- Visita: tiene que estar abierta y ser de quien llama (o el dueño).
  if p_visita is not null then
    select * into v_visita from public.visitas where id = p_visita for update;
    if not found or not v_visita.abierta
       or (not v_duenio and v_visita.usuario_id is distinct from v_uid) then
      raise exception 'visita_invalida';
    end if;
    if p_cliente is null then
      p_cliente := v_visita.cliente_id;
    elsif p_cliente <> v_visita.cliente_id then
      raise exception 'visita_invalida' using detail = 'La visita es de otro cliente.';
    end if;
  end if;

  case p_tipo
  -- ── Entrega ──
  when 'entrega' then
    if p_cliente is null then
      raise exception 'falta_cliente';
    end if;
    select * into v_cliente from public.clientes where id = p_cliente and activo;
    if not found then
      raise exception 'cliente_no_existe';
    end if;
    if v_tubo.estado not in ('galpon_lleno', 'camion', 'galpon_vacio', 'cliente') then
      raise exception 'transicion_invalida';
    end if;
    if v_tubo.estado = 'cliente' and v_tubo.cliente_id = p_cliente then
      raise exception 'transicion_invalida' using detail = 'Ya figura en ese cliente.';
    end if;
    if v_tubo.ph_vence is not null and v_tubo.ph_vence < v_hoy and v_cfg.bloquear_entrega_ph_vencida then
      raise exception 'ph_vencida' using detail = to_char(v_tubo.ph_vence, 'DD/MM/YYYY');
    end if;
    if not p_confirmado then
      if v_tubo.estado = 'galpon_vacio' then
        v_confirmar := v_confirmar || 'Figura vacío, ¿lo entregás igual?'::text;
      elsif v_tubo.estado = 'cliente' then
        v_confirmar := v_confirmar || format(
          'Figura en %s, ¿lo movés?',
          (select nombre from public.clientes where id = v_tubo.cliente_id));
      end if;
      -- Prueba que vence dentro de "Días antes del vencimiento para dejar de entregar": se le vencería en el cliente.
      v_dias_ph := v_tubo.ph_vence - v_hoy;
      if v_dias_ph is not null and v_dias_ph >= 0 and v_dias_ph < v_cfg.dias_ph_entrega then
        v_confirmar := v_confirmar || format(
          'La prueba vence %s y se le va a vencer en el cliente. ¿Lo entregás igual?',
          case v_dias_ph when 0 then 'hoy' when 1 then 'mañana' else format('en %s días', v_dias_ph) end);
      end if;
      if cardinality(v_confirmar) > 0 then
        raise exception 'requiere_confirmacion' using detail = array_to_string(v_confirmar, ' ');
      end if;
    end if;
    v_nuevo := 'cliente';
    v_cliente_mov := p_cliente;

  -- ── Retiro ──
  when 'retiro' then
    if v_tubo.estado <> 'cliente' then
      raise exception 'transicion_invalida' using detail = 'El tubo no figura en un cliente.';
    end if;
    if p_cliente is not null and p_cliente <> v_tubo.cliente_id and not p_confirmado then
      raise exception 'requiere_confirmacion' using detail = format(
        'Figura en %s, ¿lo retirás igual?',
        (select nombre from public.clientes where id = v_tubo.cliente_id));
    end if;
    v_cliente_mov := v_tubo.cliente_id;
    select id into v_jornada from public.jornadas_camion
      where usuario_id = v_uid and fecha = v_hoy and not cerrada;
    v_nuevo := case when v_jornada is not null then 'camion' else 'galpon_vacio' end;

  -- ── Camión ──
  when 'carga_camion' then
    if v_tubo.estado <> 'galpon_lleno' then
      raise exception 'transicion_invalida' using detail = 'Solo se cargan tubos llenos del galpón.';
    end if;
    -- Cargar uno que se vence pronto: avisar antes de que salga a entregarse (QA 13/12).
    v_dias_ph := v_tubo.ph_vence - v_hoy;
    if not p_confirmado and v_dias_ph is not null and v_dias_ph >= 0 and v_dias_ph < v_cfg.dias_ph_entrega then
      raise exception 'requiere_confirmacion' using detail = format(
        'La prueba vence %s: si lo entregás, se le va a vencer en el cliente. ¿Lo cargás igual?',
        case v_dias_ph when 0 then 'hoy' when 1 then 'mañana' else format('en %s días', v_dias_ph) end);
    end if;
    -- Requiere jornada abierta: si no hay, la abre.
    insert into public.jornadas_camion (usuario_id, fecha) values (v_uid, v_hoy)
      on conflict (usuario_id, fecha) where not cerrada do nothing;
    v_nuevo := 'camion';

  when 'descarga_camion' then
    if v_tubo.estado <> 'camion' then
      raise exception 'transicion_invalida' using detail = 'El tubo no figura en el camión.';
    end if;
    -- Lleno o vacío según cómo subió: retirado de un cliente = vacío.
    select tipo into v_ultimo from public.movimientos
      where tubo_id = p_tubo order by ocurrido_en desc, created_at desc limit 1;
    v_nuevo := case when v_ultimo = 'retiro' then 'galpon_vacio' else 'galpon_lleno' end;

  -- ── Recarga ──
  when 'envio_recarga' then
    if v_tubo.estado <> 'galpon_vacio' then
      raise exception 'transicion_invalida' using detail = 'Solo se mandan a recargar tubos vacíos del galpón.';
    end if;
    v_nuevo := 'recarga';

  when 'vuelta_recarga' then
    if v_tubo.estado <> 'recarga' then
      raise exception 'transicion_invalida' using detail = 'El tubo no figura en recarga.';
    end if;
    v_nuevo := 'galpon_lleno';

  -- ── Prueba hidráulica ──
  when 'envio_prueba' then
    if v_tubo.estado in ('cliente', 'prueba') then
      raise exception 'transicion_invalida';
    end if;
    v_nuevo := 'prueba';

  when 'vuelta_prueba' then
    if v_tubo.estado <> 'prueba' then
      raise exception 'transicion_invalida' using detail = 'El tubo no figura en prueba hidráulica.';
    end if;
    if p_ph_nueva is null then
      raise exception 'falta_fecha_prueba';
    end if;
    v_nuevo := 'galpon_vacio';

  -- ── Baja ──
  when 'baja' then
    if nullif(trim(p_notas), '') is null then
      raise exception 'falta_motivo';
    end if;
    v_nuevo := 'baja';
    v_cliente_mov := v_tubo.cliente_id;

  else
    raise exception 'transicion_invalida';
  end case;

  -- Tandas: la ida se suma a una tanda que se está armando (nunca a una que ya salió, QA 13/12);
  -- si no hay, se arma una nueva. La vuelta marca el ítem.
  if p_tipo in ('envio_recarga', 'envio_prueba') then
    if v_tanda is not null then
      if not exists (
        select 1 from public.tandas
        where id = v_tanda and estado = 'armando'
          and tipo = (case when p_tipo = 'envio_recarga' then 'recarga' else 'prueba' end)::public.tipo_tanda
      ) then
        raise exception 'tanda_ya_salio';
      end if;
    else
      select id into v_tanda from public.tandas
        where tipo = (case when p_tipo = 'envio_recarga' then 'recarga' else 'prueba' end)::public.tipo_tanda
          and estado = 'armando'
        order by created_at desc limit 1;
      if v_tanda is null then
        insert into public.tandas (tipo, salida)
          values ((case when p_tipo = 'envio_recarga' then 'recarga' else 'prueba' end)::public.tipo_tanda, v_hoy)
          returning id into v_tanda;
      end if;
    end if;
    insert into public.tanda_items (tanda_id, tubo_id) values (v_tanda, p_tubo)
      on conflict (tanda_id, tubo_id) do update set volvio_en = null;
  elsif p_tipo in ('vuelta_recarga', 'vuelta_prueba') then
    update public.tanda_items ti set volvio_en = now()
      from public.tandas t
      where ti.tanda_id = t.id and ti.tubo_id = p_tubo and ti.volvio_en is null
        and (v_tanda is null or t.id = v_tanda)
      returning t.id into v_tanda;
  end if;

  insert into public.movimientos
    (tubo_id, tipo, cliente_id, visita_id, tanda_id, usuario_id, lat, lng, precision_m, notas, idempotency_key)
  values
    (p_tubo, p_tipo, v_cliente_mov, p_visita, v_tanda, v_uid, p_lat, p_lng, p_precision,
     nullif(trim(p_notas), ''), p_idempotency)
  returning id into v_mov_id;

  -- Estadías: cierra la abierta al salir del cliente y abre otra en cada entrega.
  if v_tubo.estado = 'cliente' and p_tipo in ('entrega', 'retiro', 'baja') then
    update public.estadias set hasta = v_hoy, mov_retiro_id = v_mov_id
      where tubo_id = p_tubo and hasta is null;
  end if;
  if p_tipo = 'entrega' then
    insert into public.estadias (tubo_id, cliente_id, desde, periodos_sin_cargo, mov_entrega_id)
      values (p_tubo, p_cliente, v_hoy, v_cfg.periodos_sin_cargo, v_mov_id);
    -- Primera entrega a un cliente sin ubicación: se guarda la de la entrega (§6).
    if p_lat is not null and p_lng is not null then
      update public.clientes set lat = p_lat, lng = p_lng
        where id = p_cliente and lat is null and lng is null;
    end if;
  end if;

  update public.tubos set
    estado = v_nuevo,
    cliente_id = case when v_nuevo = 'cliente' then v_cliente_mov end,
    desde = now(),
    ph_ultima = case when p_tipo = 'vuelta_prueba' then p_ph_nueva else ph_ultima end,
    certificado_path = case when p_tipo = 'vuelta_prueba' and p_certificado_path is not null
                            then p_certificado_path else certificado_path end,
    motivo_baja = case when p_tipo = 'baja' then trim(p_notas) else motivo_baja end
  where id = p_tubo;

  return jsonb_build_object('movimiento_id', v_mov_id, 'estado', v_nuevo, 'repetido', false);
end;
$$;

-- ─── Avisos: una tanda solo se atrasa si ya salió ────────────────────────────
-- Igual que la versión anterior, salvo: "tanda que no volvió" solo si está afuera, y los pospuestos del
-- empleado se le esconden solo a él.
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
          and (ap.para_usuario is null or ap.para_usuario = auth.uid())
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
    where yo.duenio and ta.estado = 'afuera' and ti.volvio_en is null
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
