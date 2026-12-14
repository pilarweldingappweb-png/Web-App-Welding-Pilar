-- QA 14/12: el empleado puede cargar un cliente nuevo desde la entrega ("¿Dónde lo dejás?" → "Cliente nuevo"),
-- solo con nombre y teléfono. No tiene acceso a la pantalla completa de clientes ni a la tabla: lo hace por
-- esta función. La ubicación se guarda sola con la entrega (registrar_movimiento la completa si falta).

create function public.crear_cliente_rapido(p_nombre text, p_telefono text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_id uuid;
begin
  if not public.es_usuario_activo() then
    raise exception 'sin_permiso';
  end if;
  if char_length(v_nombre) < 2 or char_length(v_nombre) > 120 then
    raise exception 'falta_nombre';
  end if;
  if p_telefono is not null and p_telefono !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'telefono_invalido';
  end if;
  insert into public.clientes (nombre, telefono_e164) values (v_nombre, p_telefono) returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.crear_cliente_rapido(text, text) from public, anon;
grant execute on function public.crear_cliente_rapido(text, text) to authenticated, service_role;
