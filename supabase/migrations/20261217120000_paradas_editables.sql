-- Recorrido: un retiro no puede pedir más tubos de los que tiene el cliente, y una parada
-- se puede quitar o marcar como hecha a mano (revisión de QA del 13/12).

-- Retiro pedido: como mucho los tubos que el cliente tiene ahora.
create function public.validar_pedido_retiro()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tiene int;
begin
  if new.tipo <> 'retiro' or new.hecho then
    return new;
  end if;
  -- Volver a abrir un pedido (desmarcar la parada) no lo revalida: los tubos pudieron haberse retirado ya.
  if tg_op = 'UPDATE' and new.cantidad = old.cantidad and new.tipo = old.tipo and new.cliente_id = old.cliente_id then
    return new;
  end if;
  select count(*) into v_tiene from public.tubos
    where cliente_id = new.cliente_id and estado = 'cliente';
  if v_tiene = 0 then
    raise exception 'retiro_sin_tubos';
  end if;
  if new.cantidad > v_tiene then
    raise exception 'retiro_mas_que_tubos';
  end if;
  return new;
end;
$$;

create trigger pedidos_retiro_valido
  before insert or update of cantidad, tipo, cliente_id, hecho on public.pedidos
  for each row execute function public.validar_pedido_retiro();

-- Quitar una parada de hoy. Si venía de un pedido por teléfono que no se hizo, el pedido se borra también.
create function public.quitar_parada(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pedido uuid;
begin
  if not public.es_duenio() then
    raise exception 'sin_permiso';
  end if;
  delete from public.paradas where id = p_id returning pedido_id into v_pedido;
  if not found then
    raise exception 'no_existe';
  end if;
  if v_pedido is not null then
    delete from public.pedidos where id = v_pedido and not hecho
      and not exists (select 1 from public.paradas where pedido_id = v_pedido);
  end if;
end;
$$;

-- Marcar (o desmarcar) una parada como hecha. Al marcarla, su pedido queda hecho.
create function public.marcar_parada(p_id uuid, p_hecha boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pedido uuid;
begin
  if not public.es_duenio() then
    raise exception 'sin_permiso';
  end if;
  update public.paradas set hecha = p_hecha where id = p_id returning pedido_id into v_pedido;
  if not found then
    raise exception 'no_existe';
  end if;
  if v_pedido is not null then
    update public.pedidos set hecho = p_hecha where id = v_pedido;
  end if;
end;
$$;

revoke all on function public.validar_pedido_retiro() from public, anon, authenticated;
revoke all on function public.quitar_parada(uuid), public.marcar_parada(uuid, boolean) from public, anon;
grant execute on function public.quitar_parada(uuid), public.marcar_parada(uuid, boolean) to authenticated, service_role;

-- "Lo retiro lleno" (revisión de QA): el cliente devuelve el tubo sin usar. Es un retiro normal
-- (cierra la estadía, cuenta para el alquiler igual), pero el tubo vuelve lleno al galpón.
-- Si hay día de camión abierto queda en el camión y un ajuste deja constancia de que va lleno:
-- al bajarlo del camión, la descarga mira el último movimiento y lo deja en "lleno".
create function public.retirar_lleno(
  p_tubo uuid,
  p_cliente uuid default null,
  p_visita uuid default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_precision double precision default null,
  p_idempotency uuid default null,
  p_confirmado bool default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_r jsonb;
begin
  v_r := public.registrar_movimiento(p_tubo, 'retiro', p_cliente, p_visita, p_lat, p_lng, p_precision,
    p_idempotency, p_confirmado, 'Lo retiró lleno: el cliente no lo usó');
  if coalesce((v_r ->> 'repetido')::bool, false) then
    return v_r;
  end if;
  if v_r ->> 'estado' = 'galpon_vacio' then
    update public.tubos set estado = 'galpon_lleno' where id = p_tubo;
    v_r := jsonb_set(v_r, '{estado}', '"galpon_lleno"');
  elsif v_r ->> 'estado' = 'camion' then
    insert into public.movimientos (tubo_id, tipo, usuario_id, ocurrido_en, notas)
      values (p_tubo, 'ajuste', auth.uid(), now() + interval '1 millisecond', 'Va lleno en el camión (lo retiró lleno)');
  end if;
  return v_r;
end;
$$;

revoke all on function public.retirar_lleno(uuid, uuid, uuid, double precision, double precision, double precision, uuid, bool) from public, anon;
grant execute on function public.retirar_lleno(uuid, uuid, uuid, double precision, double precision, double precision, uuid, bool) to authenticated, service_role;
