-- Fase 1 · Cuenta corriente: vistas de saldo y funciones de pagos (§6, §8.3).
-- Las vistas usan security_invoker: respetan la RLS de facturas y pagos (solo dueño).

-- ─── Vistas ──────────────────────────────────────────────────────────────────
create view public.v_factura_estado
with (security_invoker = true)
as
select f.id, f.cliente_id, f.numero, f.fecha, f.vencimiento, f.importe, f.periodo,
       f.archivo_path,
       coalesce(a.aplicado, 0)::numeric(12, 2) as aplicado,
       (f.importe - coalesce(a.aplicado, 0))::numeric(12, 2) as saldo,
       case
         when coalesce(a.aplicado, 0) = 0 then 'impaga'
         when coalesce(a.aplicado, 0) < f.importe then 'parcial'
         else 'pagada'
       end as estado,
       (f.vencimiento is not null and f.vencimiento < public.hoy_ar()
         and f.importe - coalesce(a.aplicado, 0) > 0) as vencida,
       case
         when f.vencimiento is not null and f.vencimiento < public.hoy_ar()
              and f.importe - coalesce(a.aplicado, 0) > 0
         then public.hoy_ar() - f.vencimiento
         else 0
       end as dias_atraso
from public.facturas f
left join (
  select pa.factura_id, sum(pa.importe) as aplicado
  from public.pago_aplicaciones pa
  join public.pagos p on p.id = pa.pago_id and p.estado = 'confirmado'
  group by pa.factura_id
) a on a.factura_id = f.id;

create view public.v_cliente_saldo
with (security_invoker = true)
as
select c.id as cliente_id, c.nombre,
       coalesce(fac.total, 0)::numeric(12, 2) as facturado,
       coalesce(pag.total, 0)::numeric(12, 2) as pagado,
       (coalesce(fac.total, 0) - coalesce(pag.total, 0))::numeric(12, 2) as saldo,
       greatest(coalesce(pag.total, 0) - coalesce(fac.total, 0), 0)::numeric(12, 2) as saldo_a_favor,
       ven.id as factura_vencida_id,
       ven.numero as factura_vencida_numero,
       ven.vencimiento as factura_vencida_vencimiento,
       coalesce(ven.dias_atraso, 0) as dias_atraso
from public.clientes c
left join (select cliente_id, sum(importe) as total from public.facturas group by cliente_id) fac
  on fac.cliente_id = c.id
left join (
  select cliente_id, sum(importe) as total from public.pagos
  where estado = 'confirmado' group by cliente_id
) pag on pag.cliente_id = c.id
left join lateral (
  select fe.id, fe.numero, fe.vencimiento, fe.dias_atraso
  from public.v_factura_estado fe
  where fe.cliente_id = c.id and fe.vencida
  order by fe.vencimiento, fe.fecha
  limit 1
) ven on true;

revoke all on public.v_factura_estado, public.v_cliente_saldo from anon, public;
grant select on public.v_factura_estado, public.v_cliente_saldo to authenticated;

-- ─── Aplicación de pagos ─────────────────────────────────────────────────────
-- Aplica lo que le queda a un pago confirmado: primero la factura elegida, después FIFO por fecha.
-- El sobrante queda como saldo a favor. Uso interno (no se expone).
create function public.aplicar_pago(p_pago uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pago public.pagos;
  v_resto numeric(12, 2);
  v_fac record;
  v_monto numeric(12, 2);
begin
  select * into v_pago from public.pagos where id = p_pago for update;
  if not found or v_pago.estado <> 'confirmado' then
    return;
  end if;
  v_resto := v_pago.importe
    - coalesce((select sum(importe) from public.pago_aplicaciones where pago_id = p_pago), 0);

  -- Bloquea las facturas del cliente para que dos pagos no se apliquen a la vez.
  perform 1 from public.facturas where cliente_id = v_pago.cliente_id for update;

  for v_fac in
    select fe.id, fe.saldo
    from public.v_factura_estado fe
    where fe.cliente_id = v_pago.cliente_id and fe.saldo > 0
    order by (fe.id = v_pago.factura_elegida_id) desc nulls last, fe.fecha, fe.numero
  loop
    exit when v_resto <= 0;
    v_monto := least(v_resto, v_fac.saldo);
    insert into public.pago_aplicaciones (pago_id, factura_id, importe)
      values (p_pago, v_fac.id, v_monto);
    v_resto := v_resto - v_monto;
  end loop;
end;
$$;

-- Rehace todas las aplicaciones de un cliente en orden de fecha de pago (tras anular).
create function public.reaplicar_cliente(p_cliente uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pago uuid;
begin
  delete from public.pago_aplicaciones pa
    using public.pagos p
    where pa.pago_id = p.id and p.cliente_id = p_cliente;
  for v_pago in
    select id from public.pagos
    where cliente_id = p_cliente and estado = 'confirmado'
    order by fecha, created_at
  loop
    perform public.aplicar_pago(v_pago);
  end loop;
end;
$$;

-- Empleado → queda a confirmar y no toca el saldo. Dueño → confirmado y aplicado.
create function public.registrar_pago(
  p_cliente uuid,
  p_importe numeric,
  p_medio public.medio_pago,
  p_fecha date default null,
  p_cheque_fecha_cobro date default null,
  p_comprobante_path text default null,
  p_factura_elegida uuid default null,
  p_idempotency uuid default null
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
     factura_elegida_id, confirmado_por, confirmado_en, idempotency_key)
  values
    (p_cliente, coalesce(p_fecha, public.hoy_ar()), p_importe, p_medio,
     case when p_medio = 'cheque' then p_cheque_fecha_cobro end, p_comprobante_path,
     case when v_duenio then 'confirmado' else 'a_confirmar' end::public.estado_pago,
     p_factura_elegida,
     case when v_duenio then auth.uid() end,
     case when v_duenio then now() end,
     p_idempotency)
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

create function public.confirmar_pago(p_pago uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_duenio() then
    raise exception 'sin_permiso';
  end if;
  update public.pagos set estado = 'confirmado', confirmado_por = auth.uid(), confirmado_en = now()
    where id = p_pago and estado = 'a_confirmar';
  if not found then
    -- Ya confirmado: no hace nada (doble toque).
    if exists (select 1 from public.pagos where id = p_pago and estado = 'confirmado') then
      return;
    end if;
    raise exception 'transicion_invalida';
  end if;
  perform public.aplicar_pago(p_pago);
end;
$$;

create function public.rechazar_pago(p_pago uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_duenio() then
    raise exception 'sin_permiso';
  end if;
  if nullif(trim(p_motivo), '') is null then
    raise exception 'falta_motivo';
  end if;
  perform set_config('app.motivo', trim(p_motivo), true);
  update public.pagos set estado = 'rechazado', motivo = trim(p_motivo)
    where id = p_pago and estado = 'a_confirmar';
  if not found then
    raise exception 'transicion_invalida';
  end if;
end;
$$;

-- Revierte sus aplicaciones y reaplica los demás pagos del cliente.
create function public.anular_pago(p_pago uuid, p_motivo text)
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
  perform set_config('app.motivo', trim(p_motivo), true);
  update public.pagos set estado = 'anulado', motivo = trim(p_motivo)
    where id = p_pago and estado = 'confirmado'
    returning cliente_id into v_cliente;
  if not found then
    raise exception 'transicion_invalida';
  end if;
  perform public.reaplicar_cliente(v_cliente);
end;
$$;

revoke all on function public.aplicar_pago(uuid), public.reaplicar_cliente(uuid) from authenticated;
grant execute on function
  public.registrar_pago(uuid, numeric, public.medio_pago, date, date, text, uuid, uuid),
  public.confirmar_pago(uuid),
  public.rechazar_pago(uuid, text),
  public.anular_pago(uuid, text)
to authenticated;
