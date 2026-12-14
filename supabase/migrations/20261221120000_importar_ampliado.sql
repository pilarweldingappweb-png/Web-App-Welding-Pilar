-- Cargar varios clientes ampliado y avisos (QA 14/12).
--  1. Campos nuevos del cliente: email, localidad y condición frente al IVA (el precio de alquiler propio ya
--     existía: alquiler_mes_propio).
--  2. Lo que el dueño eligió para cada columna desconocida de una planilla, para la próxima importación.
--  3. importar_clientes(jsonb) recibe los campos nuevos, el precio propio y la ubicación.
--  4. completar_clientes(jsonb): completa los datos que le faltan a clientes que ya existen, sin pisar nada.
--  5. Avisos: un tubo parado en un cliente cuya parada de hoy ya está hecha vuelve a contar.

alter table public.clientes
  add column email text check (email is null or (length(email) <= 120 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  add column localidad text check (localidad is null or length(localidad) <= 80),
  add column condicion_iva text check (condicion_iva is null or length(condicion_iva) <= 60);

alter table public.negocio_config
  add column mapeo_columnas jsonb not null default '{}'::jsonb;

-- ─── importar_clientes ─────────────────────────────────────────────────────
create or replace function public.importar_clientes(p_filas jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_fila jsonb;
  v_nombre text;
  v_norm text;
  v_cuit text;
  v_email text;
  v_precio numeric;
  v_lat double precision;
  v_lng double precision;
  v_cargados int := 0;
  v_existian int := 0;
  v_vistos text[] := '{}';
  v_cuits text[] := '{}';
begin
  if not public.es_duenio() then
    raise exception 'Solo el dueño puede cargar clientes de una planilla.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_filas) is distinct from 'array' then
    raise exception 'La planilla no tiene filas.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_filas) > 2000 then
    raise exception 'Son demasiadas filas: cargá como mucho 2000 por vez.' using errcode = '22023';
  end if;

  -- Dos cargas a la vez no pueden duplicar clientes.
  lock table public.clientes in share row exclusive mode;

  for v_fila in select * from jsonb_array_elements(p_filas) loop
    v_nombre := left(trim(coalesce(v_fila ->> 'nombre', '')), 80);
    if v_nombre = '' then
      continue;
    end if;
    v_norm := public.normalizar_nombre_cliente(v_nombre);
    v_cuit := nullif(regexp_replace(coalesce(v_fila ->> 'cuit', ''), '\D', '', 'g'), '');
    if v_cuit is not null and length(v_cuit) <> 11 then
      v_cuit := null;
    end if;

    if v_norm = any (v_vistos)
      or (v_cuit is not null and v_cuit = any (v_cuits))
      or exists (
        select 1 from public.clientes c
        where public.normalizar_nombre_cliente(c.nombre) = v_norm
           or (v_cuit is not null and regexp_replace(coalesce(c.cuit, ''), '\D', '', 'g') = v_cuit)
      ) then
      v_existian := v_existian + 1;
      continue;
    end if;

    v_email := lower(trim(coalesce(v_fila ->> 'email', '')));
    if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 120 then
      v_email := null;
    end if;
    v_precio := case when coalesce(v_fila ->> 'alquiler_mes_propio', '') ~ '^\d+(\.\d+)?$'
                     then (v_fila ->> 'alquiler_mes_propio')::numeric end;
    v_lat := case when coalesce(v_fila ->> 'lat', '') ~ '^-?\d+(\.\d+)?$' then (v_fila ->> 'lat')::double precision end;
    v_lng := case when coalesce(v_fila ->> 'lng', '') ~ '^-?\d+(\.\d+)?$' then (v_fila ->> 'lng')::double precision end;
    if v_lat is null or v_lng is null or abs(v_lat) > 90 or abs(v_lng) > 180 then
      v_lat := null;
      v_lng := null;
    end if;

    insert into public.clientes (nombre, telefono_e164, direccion, cuit, contacto, paga_alquiler, notas,
                                 razon_social, email, localidad, condicion_iva, alquiler_mes_propio, lat, lng)
    values (
      v_nombre,
      -- El teléfono llega ya en E.164 (lib/telefono.ts); si no tiene esa forma se guarda vacío.
      case when trim(coalesce(v_fila ->> 'telefono', '')) ~ '^\+54\d{10,11}$' then trim(v_fila ->> 'telefono') end,
      nullif(left(trim(coalesce(v_fila ->> 'direccion', '')), 120), ''),
      case when v_cuit is null then null
           else substr(v_cuit, 1, 2) || '-' || substr(v_cuit, 3, 8) || '-' || substr(v_cuit, 11, 1) end,
      nullif(left(trim(coalesce(v_fila ->> 'contacto', '')), 60), ''),
      coalesce((v_fila ->> 'paga_alquiler')::bool, false) or v_precio is not null,
      nullif(left(trim(coalesce(v_fila ->> 'notas', '')), 500), ''),
      nullif(left(trim(coalesce(v_fila ->> 'razon_social', '')), 120), ''),
      v_email,
      nullif(left(trim(coalesce(v_fila ->> 'localidad', '')), 80), ''),
      nullif(left(trim(coalesce(v_fila ->> 'condicion_iva', '')), 60), ''),
      v_precio,
      v_lat,
      v_lng
    );
    v_vistos := v_vistos || v_norm;
    if v_cuit is not null then
      v_cuits := v_cuits || v_cuit;
    end if;
    v_cargados := v_cargados + 1;
  end loop;

  return jsonb_build_object('cargados', v_cargados, 'existian', v_existian);
end;
$$;

-- ─── completar_clientes ────────────────────────────────────────────────────
-- [{id, cuit?, direccion?, telefono?, email?, localidad?, condicion_iva?, razon_social?, contacto?, lat?, lng?}]
-- Solo llena lo que está vacío: nunca pisa un dato que el cliente ya tiene.
create function public.completar_clientes(p_filas jsonb)
returns int
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_fila jsonb;
  v_cuit text;
  v_email text;
  v_lat double precision;
  v_lng double precision;
  v_n int := 0;
  v_cambio int;
begin
  if not public.es_duenio() then
    raise exception 'Solo el dueño puede completar datos de clientes.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_filas) is distinct from 'array' or jsonb_array_length(p_filas) > 2000 then
    raise exception 'La lista no es válida.' using errcode = '22023';
  end if;
  for v_fila in select * from jsonb_array_elements(p_filas) loop
    v_cuit := nullif(regexp_replace(coalesce(v_fila ->> 'cuit', ''), '\D', '', 'g'), '');
    v_cuit := case when v_cuit is not null and length(v_cuit) = 11
                   then substr(v_cuit, 1, 2) || '-' || substr(v_cuit, 3, 8) || '-' || substr(v_cuit, 11, 1) end;
    v_email := lower(trim(coalesce(v_fila ->> 'email', '')));
    if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 120 then
      v_email := null;
    end if;
    v_lat := case when coalesce(v_fila ->> 'lat', '') ~ '^-?\d+(\.\d+)?$' then (v_fila ->> 'lat')::double precision end;
    v_lng := case when coalesce(v_fila ->> 'lng', '') ~ '^-?\d+(\.\d+)?$' then (v_fila ->> 'lng')::double precision end;
    if v_lat is null or v_lng is null or abs(v_lat) > 90 or abs(v_lng) > 180 then
      v_lat := null;
      v_lng := null;
    end if;
    update public.clientes c set
      cuit = coalesce(c.cuit, v_cuit),
      direccion = coalesce(c.direccion, nullif(left(trim(coalesce(v_fila ->> 'direccion', '')), 120), '')),
      telefono_e164 = coalesce(c.telefono_e164,
        case when trim(coalesce(v_fila ->> 'telefono', '')) ~ '^\+54\d{10,11}$' then trim(v_fila ->> 'telefono') end),
      email = coalesce(c.email, v_email),
      localidad = coalesce(c.localidad, nullif(left(trim(coalesce(v_fila ->> 'localidad', '')), 80), '')),
      condicion_iva = coalesce(c.condicion_iva, nullif(left(trim(coalesce(v_fila ->> 'condicion_iva', '')), 60), '')),
      razon_social = coalesce(c.razon_social, nullif(left(trim(coalesce(v_fila ->> 'razon_social', '')), 120), '')),
      contacto = coalesce(c.contacto, nullif(left(trim(coalesce(v_fila ->> 'contacto', '')), 60), '')),
      lat = case when c.lat is null and c.lng is null then v_lat else c.lat end,
      lng = case when c.lat is null and c.lng is null then v_lng else c.lng end
    where c.id = (v_fila ->> 'id')::uuid
      and row(c.cuit, c.direccion, c.telefono_e164, c.email, c.localidad, c.condicion_iva, c.razon_social, c.contacto, c.lat, c.lng)
          is distinct from row(
            coalesce(c.cuit, v_cuit),
            coalesce(c.direccion, nullif(left(trim(coalesce(v_fila ->> 'direccion', '')), 120), '')),
            coalesce(c.telefono_e164, case when trim(coalesce(v_fila ->> 'telefono', '')) ~ '^\+54\d{10,11}$' then trim(v_fila ->> 'telefono') end),
            coalesce(c.email, v_email),
            coalesce(c.localidad, nullif(left(trim(coalesce(v_fila ->> 'localidad', '')), 80), '')),
            coalesce(c.condicion_iva, nullif(left(trim(coalesce(v_fila ->> 'condicion_iva', '')), 60), '')),
            coalesce(c.razon_social, nullif(left(trim(coalesce(v_fila ->> 'razon_social', '')), 120), '')),
            coalesce(c.contacto, nullif(left(trim(coalesce(v_fila ->> 'contacto', '')), 60), '')),
            case when c.lat is null and c.lng is null then v_lat else c.lat end,
            case when c.lat is null and c.lng is null then v_lng else c.lng end);
    get diagnostics v_cambio = row_count;
    v_n := v_n + v_cambio;
  end loop;
  return v_n;
end;
$$;
revoke all on function public.completar_clientes(jsonb) from public, anon;
grant execute on function public.completar_clientes(jsonb) to authenticated, service_role;

-- ─── Avisos: parada hecha ──────────────────────────────────────────────────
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

