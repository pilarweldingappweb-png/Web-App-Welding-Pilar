-- Benchmarking UX 1.1 (pedido de Ivana, 15/12): quitar un tubo de la visita abierta antes de firmar.
-- Cada movimiento guarda cómo estaba el tubo antes (lo completa un trigger), y `quitar_de_visita` deshace el
-- último movimiento del tubo en esa visita: devuelve el tubo a como estaba, arregla las estadías y borra el
-- movimiento. Queda registrado en auditoría.

alter table public.movimientos
  add column estado_anterior public.estado_tubo,
  add column cliente_anterior uuid,
  add column desde_anterior timestamptz;

-- Al insertar el movimiento el tubo todavía no cambió: lo que hay en `tubos` es el "antes".
create or replace function public.guardar_estado_anterior()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select estado, cliente_id, desde into new.estado_anterior, new.cliente_anterior, new.desde_anterior
    from public.tubos where id = new.tubo_id;
  return new;
end;
$$;

create trigger movimientos_estado_anterior
  before insert on public.movimientos
  for each row execute function public.guardar_estado_anterior();

create or replace function public.quitar_de_visita(p_visita uuid, p_tubo uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_visita public.visitas;
  v_mov public.movimientos;
  v_ultimo uuid;
begin
  if not public.es_usuario_activo() then
    raise exception 'sin_permiso';
  end if;
  select * into v_visita from public.visitas where id = p_visita for update;
  if not found or not v_visita.abierta
     or (not public.es_duenio() and v_visita.usuario_id is distinct from v_uid) then
    raise exception 'visita_invalida';
  end if;

  perform 1 from public.tubos where id = p_tubo for update;
  select * into v_mov from public.movimientos
    where visita_id = p_visita and tubo_id = p_tubo
    order by ocurrido_en desc, created_at desc limit 1;
  if not found then
    raise exception 'transicion_invalida' using detail = 'Ese tubo no está en esta entrega.';
  end if;
  -- Solo si después no se movió por otro lado.
  select id into v_ultimo from public.movimientos
    where tubo_id = p_tubo order by ocurrido_en desc, created_at desc limit 1;
  if v_ultimo <> v_mov.id or v_mov.estado_anterior is null then
    raise exception 'transicion_invalida' using detail = 'Ese tubo ya se movió después: no se puede quitar desde acá.';
  end if;

  -- Estadías: la que abrió la entrega se borra; la que cerró (retiro, o entrega desde otro cliente) se reabre.
  delete from public.estadias where mov_entrega_id = v_mov.id;
  update public.estadias set hasta = null, mov_retiro_id = null where mov_retiro_id = v_mov.id;

  update public.tubos set
    estado = v_mov.estado_anterior,
    cliente_id = v_mov.cliente_anterior,
    desde = coalesce(v_mov.desde_anterior, desde)
  where id = p_tubo;

  insert into public.auditoria (tabla, registro_id, accion, antes, usuario_id, motivo)
    values ('movimientos', v_mov.id, 'quitar_de_visita', to_jsonb(v_mov), v_uid, 'Quitado de la entrega antes de firmar');
  delete from public.movimientos where id = v_mov.id;

  return jsonb_build_object('estado', v_mov.estado_anterior);
end;
$$;

revoke all on function public.quitar_de_visita(uuid, uuid) from public, anon;
grant execute on function public.quitar_de_visita(uuid, uuid) to authenticated;
revoke all on function public.guardar_estado_anterior() from public, anon, authenticated;
