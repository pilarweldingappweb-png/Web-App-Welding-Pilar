-- Fase 1 · Funciones de movimientos, visitas y remitos (§6, §8.1, §8.7).
-- Errores: `raise exception '<codigo>'` con el detalle en DETAIL. La app traduce el código (§11).
--   sin_permiso · tubo_no_existe · cliente_no_existe · transicion_invalida · requiere_confirmacion
--   ph_vencida · falta_cliente · falta_motivo · falta_fecha_prueba · visita_invalida · visita_vacia

-- ─── Movimiento de un tubo ───────────────────────────────────────────────────
create function public.registrar_movimiento(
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
        raise exception 'requiere_confirmacion' using detail = 'Figura vacío, ¿lo entregás igual?';
      elsif v_tubo.estado = 'cliente' then
        raise exception 'requiere_confirmacion' using detail = format(
          'Figura en %s, ¿lo movés?',
          (select nombre from public.clientes where id = v_tubo.cliente_id));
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

  -- Tandas: la ida se suma a la tanda abierta del tipo (o crea una); la vuelta marca el ítem.
  if p_tipo in ('envio_recarga', 'envio_prueba') then
    if v_tanda is null then
      select id into v_tanda from public.tandas
        where tipo = (case when p_tipo = 'envio_recarga' then 'recarga' else 'prueba' end)::public.tipo_tanda
          and not cerrada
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

-- ─── Visitas ─────────────────────────────────────────────────────────────────
create function public.abrir_visita(
  p_cliente uuid,
  p_lat double precision default null,
  p_lng double precision default null,
  p_precision double precision default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.es_usuario_activo() then
    raise exception 'sin_permiso';
  end if;
  if not exists (select 1 from public.clientes where id = p_cliente and activo) then
    raise exception 'cliente_no_existe';
  end if;
  insert into public.visitas (cliente_id, usuario_id, lat, lng, precision_m)
    values (p_cliente, auth.uid(), p_lat, p_lng, p_precision)
    returning id into v_id;
  return v_id;
end;
$$;

-- Cierra la visita y crea el remito con número correlativo y token. Devuelve el id del remito.
-- Repetir la llamada sobre una visita ya cerrada devuelve el mismo remito.
create function public.cerrar_visita(
  p_visita uuid,
  p_firma_path text default null,
  p_firmante text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_visita public.visitas;
  v_remito uuid;
begin
  if not public.es_usuario_activo() then
    raise exception 'sin_permiso';
  end if;
  select * into v_visita from public.visitas where id = p_visita for update;
  if not found or (not public.es_duenio() and v_visita.usuario_id is distinct from auth.uid()) then
    raise exception 'visita_invalida';
  end if;
  if not v_visita.abierta then
    select id into v_remito from public.remitos where visita_id = p_visita;
    return v_remito;
  end if;
  if not exists (
    select 1 from public.movimientos where visita_id = p_visita and tipo in ('entrega', 'retiro')
  ) then
    raise exception 'visita_vacia';
  end if;

  update public.visitas set
    abierta = false,
    cerrada_en = now(),
    firma_path = p_firma_path,
    firmante = nullif(trim(p_firmante), '')
  where id = p_visita;

  insert into public.remitos (visita_id, cliente_id, fecha, token)
    values (p_visita, v_visita.cliente_id, now(),
            translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/', '-_'))
    returning id into v_remito;

  insert into public.remito_items (remito_id, tubo_id, accion)
    select v_remito, m.tubo_id,
           case when m.tipo = 'entrega' then 'entregado' else 'retirado' end
    from public.movimientos m
    where m.visita_id = p_visita and m.tipo in ('entrega', 'retiro')
    order by m.ocurrido_en;

  return v_remito;
end;
$$;

-- El servidor guarda la ruta del PDF después de generarlo.
create function public.guardar_pdf_remito(p_remito uuid, p_pdf_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_usuario_activo() then
    raise exception 'sin_permiso';
  end if;
  update public.remitos r set pdf_path = p_pdf_path
  where r.id = p_remito
    and (public.es_duenio() or exists (
      select 1 from public.visitas v where v.id = r.visita_id and v.usuario_id = auth.uid()));
  if not found then
    raise exception 'sin_permiso';
  end if;
end;
$$;

grant execute on function
  public.registrar_movimiento(uuid, public.tipo_movimiento, uuid, uuid, double precision,
    double precision, double precision, uuid, bool, text, date, text, uuid),
  public.abrir_visita(uuid, double precision, double precision, double precision),
  public.cerrar_visita(uuid, text, text),
  public.guardar_pdf_remito(uuid, text)
to authenticated;
