-- Borrar una factura mal cargada (Rubén, 21/12). Solo el dueño y con motivo, como anular_pago.
-- La auditoría guarda la factura entera (antes) con el motivo. El archivo queda en Storage.
-- Los pagos que la habían elegido quedan sin elegir y todos los pagos del cliente se reaplican.
create function public.borrar_factura(p_factura uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cliente uuid;
begin
  if not public.es_duenio() then
    raise exception 'sin_permiso';
  end if;
  if nullif(trim(p_motivo), '') is null then
    raise exception 'falta_motivo';
  end if;
  select cliente_id into v_cliente from public.facturas where id = p_factura for update;
  if not found then
    raise exception 'factura_no_existe';
  end if;
  -- Que no se aplique un pago del cliente mientras tanto.
  perform 1 from public.facturas where cliente_id = v_cliente for update;
  perform set_config('app.motivo', trim(p_motivo), true);
  update public.pagos set factura_elegida_id = null where factura_elegida_id = p_factura;
  delete from public.facturas where id = p_factura;
  perform public.reaplicar_cliente(v_cliente);
end;
$$;

revoke all on function public.borrar_factura(uuid, text) from public, anon;
grant execute on function public.borrar_factura(uuid, text) to authenticated;
