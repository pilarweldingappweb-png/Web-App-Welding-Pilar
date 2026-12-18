-- QA en producción 18/12 (F-09, pedido de Ivana): nota opcional en el pago, como ya tenía la factura.
-- Hasta 300 letras en las dos. `registrar_pago` suma `p_notas` (se reemplaza la función: misma lógica).

alter table public.pagos add column notas text;
alter table public.pagos add constraint pagos_notas_largo check (notas is null or char_length(notas) <= 300);
alter table public.facturas add constraint facturas_notas_largo check (notas is null or char_length(notas) <= 300);

drop function public.registrar_pago(uuid, numeric, public.medio_pago, date, date, text, uuid, uuid);

create function public.registrar_pago(
  p_cliente uuid,
  p_importe numeric,
  p_medio public.medio_pago,
  p_fecha date default null,
  p_cheque_fecha_cobro date default null,
  p_comprobante_path text default null,
  p_factura_elegida uuid default null,
  p_idempotency uuid default null,
  p_notas text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_duenio bool := public.es_duenio();
  v_id uuid;
begin
  if not public.es_usuario_activo() then
    raise exception 'sin_permiso';
  end if;
  if p_idempotency is not null then
    select id into v_id from public.pagos where idempotency_key = p_idempotency;
    if found then
      return v_id;
    end if;
  end if;
  if p_notas is not null and char_length(p_notas) > 300 then
    raise exception 'nota_larga';
  end if;
  if p_importe is null or p_importe <= 0 then
    raise exception 'importe_invalido';
  end if;
  if not exists (select 1 from public.clientes where id = p_cliente) then
    raise exception 'cliente_no_existe';
  end if;
  if p_factura_elegida is not null and not exists (
    select 1 from public.facturas where id = p_factura_elegida and cliente_id = p_cliente
  ) then
    raise exception 'factura_no_existe';
  end if;

  insert into public.pagos
    (cliente_id, fecha, importe, medio, cheque_fecha_cobro, comprobante_path, estado,
     factura_elegida_id, confirmado_por, confirmado_en, idempotency_key, notas)
  values
    (p_cliente, coalesce(p_fecha, public.hoy_ar()), p_importe, p_medio,
     case when p_medio = 'cheque' then p_cheque_fecha_cobro end, p_comprobante_path,
     case when v_duenio then 'confirmado' else 'a_confirmar' end::public.estado_pago,
     p_factura_elegida,
     case when v_duenio then auth.uid() end,
     case when v_duenio then now() end,
     p_idempotency, nullif(btrim(p_notas), ''))
  on conflict (idempotency_key) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.pagos where idempotency_key = p_idempotency;
    return v_id;
  end if;
  if v_duenio then
    perform public.aplicar_pago(v_id);
  end if;
  return v_id;
end;
$$;

revoke all on function public.registrar_pago(uuid, numeric, public.medio_pago, date, date, text, uuid, uuid, text) from public, anon;
grant execute on function public.registrar_pago(uuid, numeric, public.medio_pago, date, date, text, uuid, uuid, text) to authenticated, service_role;
