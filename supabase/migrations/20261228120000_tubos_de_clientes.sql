-- Tubos de clientes (Rubén, 23/12): tubos que no son del negocio, casi siempre sin etiqueta. Se cargan a mano,
-- se ve de quién son y nunca pagan alquiler. Un tubo sin fila en tubos_de_clientes es nuestro.
--
-- Va en una tabla aparte y no como columna de tubos: con dos relaciones de tubos a clientes, la API no sabe
-- cuál usar en "clientes(nombre)" y se romperían las pantallas ya publicadas.

create table public.tubos_de_clientes (
  tubo_id uuid primary key references public.tubos (id) on delete cascade,
  cliente_id uuid not null references public.clientes (id),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
create index tubos_de_clientes_cliente on public.tubos_de_clientes (cliente_id);

alter table public.tubos_de_clientes enable row level security;
create policy duenio_lee on public.tubos_de_clientes for select to authenticated using (public.es_duenio());
revoke all on public.tubos_de_clientes from public, anon, authenticated;
grant select on public.tubos_de_clientes to authenticated;
grant all on public.tubos_de_clientes to service_role;

-- Números para los que no tienen ninguno grabado (C-1, C-2…).
create sequence public.tubos_sin_numero_seq;
revoke all on sequence public.tubos_sin_numero_seq from public, anon, authenticated;

-- ─── La vista del empleado dice de quién es ──────────────────────────────────
create or replace view public.v_tubo_publico
with (security_barrier = true)
as
select t.id, t.codigo, t.numero_grabado, g.nombre as gas, t.capacidad, t.estado,
       t.cliente_id, c.nombre as cliente_nombre, t.ph_vence,
       d.cliente_id as propietario_id, p.nombre as propietario_nombre
from public.tubos t
join public.tipos_gas g on g.id = t.gas_id
left join public.clientes c on c.id = t.cliente_id
left join public.tubos_de_clientes d on d.tubo_id = t.id
left join public.clientes p on p.id = d.cliente_id
where public.es_usuario_activo();

-- ─── Alta de un tubo de un cliente: dueño y empleado ─────────────────────────
-- El empleado la necesita en la calle (como crear_cliente_rapido). El código lleva "-C" para no confundirse
-- nunca con uno nuestro ni con el de otro cliente que tenga el mismo número: 12345-C, 12345-C2; sin número, C-1.
create function public.alta_tubo_cliente(
  p_cliente uuid,
  p_gas uuid,
  p_numero text default null,
  p_capacidad text default null,
  p_ph_ultima date default null,
  p_estado public.estado_tubo default 'cliente',
  p_confirmado bool default false,
  p_idempotency uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_numero text := nullif(upper(regexp_replace(coalesce(p_numero, ''), '\s', '', 'g')), '');
  v_codigo text;
  v_otro text;
  v_id uuid;
  v_mov uuid;
  v_n int := 1;
begin
  if not public.es_usuario_activo() then
    raise exception 'sin_permiso';
  end if;
  -- Altas de a una: dos a la vez no pueden elegir el mismo código ni repetir el mismo pedido.
  perform pg_advisory_xact_lock(hashtext('alta_tubo_cliente'));
  if p_idempotency is not null then
    select t.id, t.codigo into v_id, v_codigo
      from public.movimientos m join public.tubos t on t.id = m.tubo_id
      where m.idempotency_key = p_idempotency;
    if found then
      return jsonb_build_object('id', v_id, 'codigo', v_codigo);
    end if;
  end if;
  if not exists (select 1 from public.clientes where id = p_cliente and activo) then
    raise exception 'cliente_no_existe';
  end if;
  if p_estado not in ('cliente', 'galpon_lleno', 'galpon_vacio') then
    raise exception 'transicion_invalida';
  end if;
  if v_numero is not null and v_numero !~ '^[A-Z0-9-]{1,20}$' then
    raise exception 'numero_invalido';
  end if;
  if p_ph_ultima > public.hoy_ar() then
    raise exception 'fecha_invalida';
  end if;

  if v_numero is null then
    loop
      v_codigo := 'C-' || nextval('public.tubos_sin_numero_seq');
      exit when not exists (select 1 from public.tubos where upper(codigo) = v_codigo);
    end loop;
  else
    -- El mismo número en el mismo cliente es el mismo tubo.
    if exists (
      select 1 from public.tubos t join public.tubos_de_clientes d on d.tubo_id = t.id
      where d.cliente_id = p_cliente and upper(t.numero_grabado) = v_numero and t.estado <> 'baja'
    ) then
      raise exception 'duplicado' using detail = v_numero;
    end if;
    if not p_confirmado then
      select t.codigo into v_otro from public.tubos t
        where (upper(t.numero_grabado) = v_numero or upper(t.codigo) = v_numero)
          and t.estado <> 'baja' and not exists (select 1 from public.tubos_de_clientes d where d.tubo_id = t.id)
        limit 1;
      if found then
        raise exception 'requiere_confirmacion' using detail =
          format('Ya hay un tubo nuestro con ese número: %s. ¿Seguro que este es del cliente?', v_otro);
      end if;
    end if;
    v_codigo := v_numero || '-C';
    while exists (select 1 from public.tubos where upper(codigo) = v_codigo) loop
      v_n := v_n + 1;
      v_codigo := v_numero || '-C' || v_n;
    end loop;
  end if;

  insert into public.tubos (codigo, numero_grabado, gas_id, capacidad, ph_ultima, estado, cliente_id)
    values (v_codigo, v_numero, p_gas, nullif(trim(p_capacidad), ''), p_ph_ultima, p_estado,
            case when p_estado = 'cliente' then p_cliente end)
    returning id into v_id;
  insert into public.tubos_de_clientes (tubo_id, cliente_id) values (v_id, p_cliente);
  insert into public.movimientos (tubo_id, tipo, cliente_id, usuario_id, idempotency_key)
    values (v_id, 'alta', case when p_estado = 'cliente' then p_cliente end, auth.uid(), p_idempotency)
    returning id into v_mov;
  -- Está en lo del cliente: lleva su estadía abierta, como cualquier tubo que está en un cliente.
  if p_estado = 'cliente' then
    insert into public.estadias (tubo_id, cliente_id, desde, mov_entrega_id)
      values (v_id, p_cliente, public.hoy_ar(), v_mov);
  end if;
  return jsonb_build_object('id', v_id, 'codigo', v_codigo);
end;
$$;

-- ─── Cambiar de quién es (solo dueño): un error de carga o un cambio de tubos ───
-- p_cliente null = es nuestro. El código no cambia: puede estar escrito o pegado en el tubo.
create function public.cambiar_propietario(p_tubo uuid, p_cliente uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_antes uuid;
begin
  if not public.es_duenio() then
    raise exception 'sin_permiso';
  end if;
  perform 1 from public.tubos where id = p_tubo for update;
  if not found then
    raise exception 'tubo_no_existe';
  end if;
  if p_cliente is not null and not exists (select 1 from public.clientes where id = p_cliente and activo) then
    raise exception 'cliente_no_existe';
  end if;
  select cliente_id into v_antes from public.tubos_de_clientes where tubo_id = p_tubo;
  if v_antes is not distinct from p_cliente then
    return;
  end if;
  if p_cliente is null then
    delete from public.tubos_de_clientes where tubo_id = p_tubo;
  else
    insert into public.tubos_de_clientes (tubo_id, cliente_id) values (p_tubo, p_cliente)
      on conflict (tubo_id) do update set cliente_id = excluded.cliente_id;
  end if;
  insert into public.auditoria (tabla, registro_id, accion, antes, despues, usuario_id)
    values ('tubos_de_clientes', p_tubo, 'cambiar_propietario',
            jsonb_build_object('cliente_id', v_antes), jsonb_build_object('cliente_id', p_cliente), auth.uid());
end;
$$;

revoke all on function public.alta_tubo_cliente(uuid, uuid, text, text, date, public.estado_tubo, bool, uuid),
  public.cambiar_propietario(uuid, uuid) from public, anon;
grant execute on function public.alta_tubo_cliente(uuid, uuid, text, text, date, public.estado_tubo, bool, uuid),
  public.cambiar_propietario(uuid, uuid) to authenticated, service_role;

-- ─── Buscar: una etiqueta nuestra (12345WP) no encuentra el 12345 de un cliente ───
create or replace function public.buscar_tubo(p_texto text)
returns setof public.v_tubo_publico
language sql
stable
set search_path = ''
as $$
  with t as (select upper(regexp_replace(coalesce(p_texto, ''), '\s', '', 'g')) as txt),
  n as (select txt, substring(txt from '^P?([0-9]+)(?:WP)?$') as num from t)
  select v.*
  from public.v_tubo_publico v, n
  where n.txt <> ''
    and (
      upper(v.codigo) = n.txt
      or v.numero_grabado = n.txt
      or (n.num is not null and upper(v.codigo) in ('P' || n.num || 'WP', n.num || 'WP'))
      or (n.txt ~ '^P?[0-9]+WP$' and v.numero_grabado = n.num and v.propietario_id is null)
    )
  order by (upper(v.codigo) = n.txt) desc, v.codigo
  limit 5
$$;

-- ─── Alquiler: los tubos de clientes no pagan ────────────────────────────────
-- Igual que la versión anterior, salvo la última condición. El acarreo sí se cobra: el viaje se hizo.
create or replace function public.cargos_alquiler(p_anio int, p_mes int, p_hoy date default null)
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
    and not exists (select 1 from public.tubos_de_clientes d where d.tubo_id = t.id)
  order by c.nombre, t.codigo, k;
end;
$$;

-- ─── "Llevar llenos": los de clientes no son stock nuestro ───────────────────
create or replace function public.validar_pedido_entrega()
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
    where ((estado = 'galpon_lleno' and (ph_vence is null or ph_vence >= public.hoy_ar()))
       or estado = 'camion')
      and not exists (select 1 from public.tubos_de_clientes d where d.tubo_id = tubos.id);
  if v_hay = 0 then
    raise exception 'entrega_sin_llenos';
  end if;
  if new.cantidad > v_hay then
    raise exception 'entrega_mas_que_llenos';
  end if;
  return new;
end;
$$;

create or replace function public.llenos_para_entregar()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.es_usuario_activo() then (
    select count(*)::int from public.tubos
    where ((estado = 'galpon_lleno' and (ph_vence is null or ph_vence >= public.hoy_ar()))
       or estado = 'camion')
      and not exists (select 1 from public.tubos_de_clientes d where d.tubo_id = tubos.id)
  ) else 0 end
$$;

-- ─── Avisos: "parado" y "sin movimiento" no cuentan en lo de su dueño ────────
create or replace function public.avisos()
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
  -- Solo las paradas de hoy que faltan: si la parada ya se hizo y el tubo sigue ahí, vuelve a contar (QA 14/12).
  recorrido as (select distinct p.cliente_id from public.paradas p where p.fecha = public.hoy_ar() and p.cliente_id is not null and not p.hecha),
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
      -- Un tubo de un cliente que está en lo de su dueño no está "parado".
      and not exists (select 1 from public.tubos_de_clientes d where d.tubo_id = t.id and d.cliente_id = e.cliente_id)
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
      and not exists (select 1 from public.tubos_de_clientes d where d.tubo_id = t.id and d.cliente_id = t.cliente_id)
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

-- ─── Entregar un tubo de un cliente en otro: pide confirmar ──────────────────
-- Igual que la versión anterior, salvo esa pregunta.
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
  v_de uuid;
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
      -- Tubo de un cliente que se está dejando en otro: puede ser un cambio, pero se pregunta.
      select cliente_id into v_de from public.tubos_de_clientes where tubo_id = p_tubo;
      if v_de is not null and v_de <> p_cliente then
        v_confirmar := v_confirmar || format(
          'Este tubo es de %s. ¿Se lo dejás igual a %s?',
          (select nombre from public.clientes where id = v_de), v_cliente.nombre);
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
