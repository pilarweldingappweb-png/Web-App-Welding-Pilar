-- Tarea 5 · Cargar varios clientes de una vez desde una planilla (pruebas 5.14–5.18).
-- Una sola transacción, solo el dueño, e idempotente: un cliente que ya existe (mismo nombre
-- normalizado o mismo CUIT) se saltea, también si se sube dos veces el mismo archivo.

-- "Metalúrgica Fernández S.R.L." → "metalurgica fernandez". Igual que normalizarNombre() en lib/importar-clientes.ts.
create function public.normalizar_nombre_cliente(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select trim(regexp_replace(
    regexp_replace(
      regexp_replace(
        translate(lower(coalesce(p, '')), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc'),
        '\m(s\.?\s*r\.?\s*l|s\.?\s*a\.?\s*s|s\.?\s*a|s\.?\s*h|s\.?\s*c)\.?(?=\s|$)', ' ', 'g'),
      '[^a-z0-9]+', ' ', 'g'),
    '\s+', ' ', 'g'))
$$;

create function public.importar_clientes(p_filas jsonb)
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

    insert into public.clientes (nombre, telefono_e164, direccion, cuit, contacto, paga_alquiler, notas)
    values (
      v_nombre,
      -- El teléfono llega ya en E.164 (lib/telefono.ts); si no tiene esa forma se guarda vacío.
      case when trim(coalesce(v_fila ->> 'telefono', '')) ~ '^\+54\d{10,11}$' then trim(v_fila ->> 'telefono') end,
      nullif(left(trim(coalesce(v_fila ->> 'direccion', '')), 120), ''),
      case when v_cuit is null then null
           else substr(v_cuit, 1, 2) || '-' || substr(v_cuit, 3, 8) || '-' || substr(v_cuit, 11, 1) end,
      nullif(left(trim(coalesce(v_fila ->> 'contacto', '')), 60), ''),
      coalesce((v_fila ->> 'paga_alquiler')::bool, false),
      nullif(left(trim(coalesce(v_fila ->> 'notas', '')), 500), '')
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

revoke all on function public.importar_clientes(jsonb), public.normalizar_nombre_cliente(text) from public, anon;
grant execute on function public.importar_clientes(jsonb), public.normalizar_nombre_cliente(text) to authenticated;
