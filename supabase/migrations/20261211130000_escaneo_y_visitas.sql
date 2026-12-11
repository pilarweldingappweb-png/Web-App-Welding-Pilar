-- Fase 2 · Escaneo, alta de tubos, visitas y remitos (§1, §8.7, §8.8).

-- ─── Búsqueda de un tubo por lo escaneado o escrito ─────────────────────────
-- Busca siempre por código y por número grabado (§1). Solo números → también 'P' || n || 'WP'.
create function public.buscar_tubo(p_texto text)
returns setof public.v_tubo_publico
language sql
stable
set search_path = ''
as $$
  with t as (select upper(regexp_replace(coalesce(p_texto, ''), '\s', '', 'g')) as txt)
  select v.*
  from public.v_tubo_publico v, t
  where t.txt <> ''
    and (
      upper(v.codigo) = t.txt
      or v.numero_grabado = t.txt
      or (t.txt ~ '^[0-9]+$' and upper(v.codigo) = 'P' || t.txt || 'WP')
      or (t.txt ~ '^P[0-9]+WP$' and v.numero_grabado = substring(t.txt from 2 for length(t.txt) - 3))
    )
  order by (upper(v.codigo) = t.txt) desc, v.codigo
  limit 5
$$;

-- ─── Alta de un tubo (modo censo) ────────────────────────────────────────────
create function public.alta_tubo(
  p_codigo text,
  p_gas uuid,
  p_numero_grabado text default null,
  p_capacidad text default null,
  p_material text default null,
  p_anio int default null,
  p_ph_ultima date default null,
  p_estado public.estado_tubo default 'galpon_lleno',
  p_idempotency uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_codigo text := upper(regexp_replace(coalesce(p_codigo, ''), '\s', '', 'g'));
  v_id uuid;
begin
  if not public.es_duenio() then
    raise exception 'sin_permiso';
  end if;
  if p_idempotency is not null then
    select tubo_id into v_id from public.movimientos where idempotency_key = p_idempotency;
    if found then
      return v_id;
    end if;
  end if;
  if v_codigo = '' then
    raise exception 'falta_codigo';
  end if;
  if p_estado not in ('galpon_lleno', 'galpon_vacio') then
    raise exception 'transicion_invalida' using detail = 'Un tubo nuevo entra lleno o vacío al galpón.';
  end if;
  if exists (select 1 from public.tubos where upper(codigo) = v_codigo) then
    raise exception 'duplicado' using detail = v_codigo;
  end if;

  insert into public.tubos
    (codigo, numero_grabado, gas_id, capacidad, material, anio_fabricacion, ph_ultima, estado)
  values
    (v_codigo, nullif(trim(p_numero_grabado), ''), p_gas, nullif(trim(p_capacidad), ''),
     nullif(trim(p_material), ''), p_anio, p_ph_ultima, p_estado)
  returning id into v_id;

  insert into public.movimientos (tubo_id, tipo, usuario_id, idempotency_key)
    values (v_id, 'alta', auth.uid(), p_idempotency);
  return v_id;
end;
$$;

-- ─── Detalle de una visita (el empleado no lee movimientos) ─────────────────
create function public.detalle_visita(p_visita uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_visita public.visitas;
  v_resultado jsonb;
begin
  select * into v_visita from public.visitas where id = p_visita;
  if not found or not public.es_usuario_activo()
     or (not public.es_duenio() and v_visita.usuario_id is distinct from auth.uid()) then
    raise exception 'visita_invalida';
  end if;
  select jsonb_build_object(
    'id', v_visita.id,
    'abierta', v_visita.abierta,
    'cliente', jsonb_build_object('id', c.id, 'nombre', c.nombre, 'direccion', c.direccion),
    'remito_id', (select r.id from public.remitos r where r.visita_id = v_visita.id),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'tubo_id', t.id, 'codigo', t.codigo, 'gas', g.nombre, 'capacidad', t.capacidad,
        'accion', m.tipo, 'ocurrido_en', m.ocurrido_en
      ) order by m.ocurrido_en)
      from public.movimientos m
      join public.tubos t on t.id = m.tubo_id
      join public.tipos_gas g on g.id = t.gas_id
      where m.visita_id = v_visita.id and m.tipo in ('entrega', 'retiro')
    ), '[]'::jsonb)
  ) into v_resultado
  from public.clientes c where c.id = v_visita.cliente_id;
  return v_resultado;
end;
$$;

-- ─── Detalle de un remito: pantalla "Listo", PDF y WhatsApp ─────────────────
create function public.detalle_remito(p_remito uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_remito public.remitos;
  v_visita public.visitas;
  v_resultado jsonb;
begin
  select * into v_remito from public.remitos where id = p_remito;
  if not found then
    raise exception 'sin_permiso';
  end if;
  select * into v_visita from public.visitas where id = v_remito.visita_id;
  -- Mismo criterio que la RLS de remitos: dueño, o el empleado que hizo la visita, en el día.
  if not (
    public.es_duenio()
    or (public.es_empleado_activo() and v_visita.usuario_id = auth.uid()
        and public.fecha_ar(v_remito.fecha) = public.hoy_ar())
  ) then
    raise exception 'sin_permiso';
  end if;
  select public.datos_remito(p_remito) into v_resultado;
  return v_resultado;
end;
$$;

-- Datos del remito sin chequeo de usuario: solo para el servidor (PDF y link público).
create function public.datos_remito(p_remito uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', r.id,
    'numero', r.numero,
    'token', r.token,
    'fecha', r.fecha,
    'pdf_path', r.pdf_path,
    'visita_id', v.id,
    'firmante', v.firmante,
    'firma_path', v.firma_path,
    'lat', v.lat,
    'lng', v.lng,
    'cliente', jsonb_build_object(
      'id', c.id, 'nombre', c.nombre, 'razon_social', c.razon_social, 'cuit', c.cuit,
      'direccion', c.direccion, 'telefono_e164', c.telefono_e164
    ),
    'negocio', (select jsonb_build_object('nombre', n.nombre, 'telefono', n.telefono)
                from public.negocio_config n where n.id = 1),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'codigo', t.codigo, 'gas', g.nombre, 'capacidad', t.capacidad, 'accion', ri.accion
      ) order by ri.accion, t.codigo)
      from public.remito_items ri
      join public.tubos t on t.id = ri.tubo_id
      join public.tipos_gas g on g.id = t.gas_id
      where ri.remito_id = r.id
    ), '[]'::jsonb)
  )
  from public.remitos r
  join public.visitas v on v.id = r.visita_id
  join public.clientes c on c.id = r.cliente_id
  where r.id = p_remito
$$;

-- ─── Teléfono del cliente (desde el remito o el recordatorio, §8.8) ─────────
create function public.actualizar_telefono_cliente(p_cliente uuid, p_telefono text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_usuario_activo() then
    raise exception 'sin_permiso';
  end if;
  if p_telefono is null or p_telefono !~ '^\+[0-9]{8,15}$' then
    raise exception 'telefono_invalido';
  end if;
  update public.clientes set telefono_e164 = p_telefono where id = p_cliente and activo;
  if not found then
    raise exception 'cliente_no_existe';
  end if;
end;
$$;

-- ─── Nombre y teléfono del negocio (para textos de WhatsApp) ────────────────
create function public.datos_negocio()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.es_usuario_activo()
    then (select jsonb_build_object('nombre', nombre, 'telefono', telefono)
          from public.negocio_config where id = 1)
  end
$$;

revoke all on function public.datos_remito(uuid) from public, anon, authenticated;
grant execute on function public.datos_remito(uuid) to service_role;
revoke all on function public.buscar_tubo(text), public.alta_tubo(text, uuid, text, text, text, int, date, public.estado_tubo, uuid),
  public.detalle_visita(uuid), public.detalle_remito(uuid),
  public.actualizar_telefono_cliente(uuid, text), public.datos_negocio()
  from public, anon;
grant execute on function public.buscar_tubo(text), public.alta_tubo(text, uuid, text, text, text, int, date, public.estado_tubo, uuid),
  public.detalle_visita(uuid), public.detalle_remito(uuid),
  public.actualizar_telefono_cliente(uuid, text), public.datos_negocio()
  to authenticated, service_role;
