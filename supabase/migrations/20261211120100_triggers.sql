-- Fase 1 · Triggers: historial de la condición de alquiler y auditoría (§6).

-- ─── Historial de alquiler del cliente ───────────────────────────────────────
-- Cada alta o cambio de paga_alquiler / alquiler_mes_propio deja una fila vigente desde hoy.
-- Si cambia dos veces el mismo día, gana el último valor.
create function public.registrar_alquiler_hist()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT'
     or new.paga_alquiler is distinct from old.paga_alquiler
     or new.alquiler_mes_propio is distinct from old.alquiler_mes_propio then
    insert into public.clientes_alquiler_hist (cliente_id, paga_alquiler, alquiler_mes_propio, desde)
    values (new.id, new.paga_alquiler, new.alquiler_mes_propio, public.hoy_ar())
    on conflict (cliente_id, desde) do update
      set paga_alquiler = excluded.paga_alquiler,
          alquiler_mes_propio = excluded.alquiler_mes_propio;
  end if;
  return new;
end;
$$;

create trigger clientes_alquiler_hist
after insert or update of paga_alquiler, alquiler_mes_propio on public.clientes
for each row execute function public.registrar_alquiler_hist();

-- ─── Auditoría ───────────────────────────────────────────────────────────────
-- El motivo llega con `set local app.motivo = '…'` dentro de la función que modifica.
create function public.auditar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_motivo text := nullif(current_setting('app.motivo', true), '');
begin
  insert into public.auditoria (tabla, registro_id, accion, antes, despues, usuario_id, motivo)
  values (
    tg_table_name,
    case when tg_op = 'DELETE' then old.id else new.id end,
    lower(tg_op),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end,
    auth.uid(),
    v_motivo
  );
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger auditoria_facturas after insert or update or delete on public.facturas
for each row execute function public.auditar();
create trigger auditoria_pagos after insert or update or delete on public.pagos
for each row execute function public.auditar();
create trigger auditoria_tubos after insert or update or delete on public.tubos
for each row execute function public.auditar();
create trigger auditoria_clientes after insert or update or delete on public.clientes
for each row execute function public.auditar();
