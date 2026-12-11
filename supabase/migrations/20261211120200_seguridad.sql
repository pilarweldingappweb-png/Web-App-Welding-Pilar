-- Fase 1 · Seguridad (§7): helpers de rol, RLS en todas las tablas y vistas del empleado.

-- ─── Helpers ─────────────────────────────────────────────────────────────────
create function public.es_duenio()
returns bool
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and rol = 'duenio' and activo
  )
$$;

create function public.es_empleado_activo()
returns bool
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and rol = 'empleado' and activo
  )
$$;

-- Dueño o empleado, activo.
create function public.es_usuario_activo()
returns bool
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and activo)
$$;

-- ─── Permisos base ───────────────────────────────────────────────────────────
-- Nada para anon. authenticated pasa por RLS; las escrituras sensibles van por funciones.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all functions in schema public from anon, public;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon, public;

grant execute on function public.es_duenio(), public.es_empleado_activo(),
  public.es_usuario_activo(), public.hoy_ar(), public.fecha_ar(timestamptz) to authenticated;

-- Movimientos, auditoría, estadías e historial: nadie modifica desde el cliente.
revoke insert, update, delete, truncate on public.movimientos, public.auditoria,
  public.estadias, public.clientes_alquiler_hist, public.remitos, public.remito_items,
  public.pago_aplicaciones
  from authenticated;
-- Pagos solo entran y cambian por las funciones (registrar, confirmar, rechazar, anular).
revoke insert, update, delete, truncate on public.pagos from authenticated;
-- Visitas: se abren y cierran por función.
revoke insert, update, delete, truncate on public.visitas, public.jornadas_camion from authenticated;
-- Usuarios: los crea y edita el servidor con la service role (§8.10).
revoke insert, update, delete, truncate on public.profiles from authenticated;
revoke truncate on all tables in schema public from authenticated;

-- ─── RLS ─────────────────────────────────────────────────────────────────────
alter table public.negocio_config enable row level security;
alter table public.profiles enable row level security;
alter table public.tipos_gas enable row level security;
alter table public.tarifas enable row level security;
alter table public.clientes enable row level security;
alter table public.clientes_alquiler_hist enable row level security;
alter table public.tubos enable row level security;
alter table public.visitas enable row level security;
alter table public.movimientos enable row level security;
alter table public.estadias enable row level security;
alter table public.remitos enable row level security;
alter table public.remito_items enable row level security;
alter table public.tandas enable row level security;
alter table public.tanda_items enable row level security;
alter table public.jornadas_camion enable row level security;
alter table public.pedidos enable row level security;
alter table public.paradas enable row level security;
alter table public.facturas enable row level security;
alter table public.pagos enable row level security;
alter table public.pago_aplicaciones enable row level security;
alter table public.auditoria enable row level security;

-- Configuración: solo dueño.
create policy duenio_todo on public.negocio_config for all to authenticated
  using (public.es_duenio()) with check (public.es_duenio());

-- Perfiles: cada uno ve el suyo; el dueño ve todos.
create policy propio_o_duenio on public.profiles for select to authenticated
  using (id = auth.uid() or public.es_duenio());

-- Gases: los leen los dos; los edita el dueño.
create policy leer_activos on public.tipos_gas for select to authenticated
  using (public.es_usuario_activo());
create policy duenio_escribe on public.tipos_gas for all to authenticated
  using (public.es_duenio()) with check (public.es_duenio());

-- Tablas del dueño (lectura y escritura directa).
create policy duenio_todo on public.tarifas for all to authenticated
  using (public.es_duenio()) with check (public.es_duenio());
create policy duenio_todo on public.clientes for all to authenticated
  using (public.es_duenio()) with check (public.es_duenio());
create policy duenio_todo on public.tubos for all to authenticated
  using (public.es_duenio()) with check (public.es_duenio());
create policy duenio_todo on public.tandas for all to authenticated
  using (public.es_duenio()) with check (public.es_duenio());
create policy duenio_todo on public.tanda_items for all to authenticated
  using (public.es_duenio()) with check (public.es_duenio());
create policy duenio_todo on public.pedidos for all to authenticated
  using (public.es_duenio()) with check (public.es_duenio());
create policy duenio_todo on public.paradas for all to authenticated
  using (public.es_duenio()) with check (public.es_duenio());
create policy duenio_todo on public.facturas for all to authenticated
  using (public.es_duenio()) with check (public.es_duenio());

-- Tablas que el dueño solo lee (se escriben por funciones).
create policy duenio_lee on public.clientes_alquiler_hist for select to authenticated
  using (public.es_duenio());
create policy duenio_lee on public.movimientos for select to authenticated
  using (public.es_duenio());
create policy duenio_lee on public.estadias for select to authenticated
  using (public.es_duenio());
create policy duenio_lee on public.pagos for select to authenticated
  using (public.es_duenio());
create policy duenio_lee on public.pago_aplicaciones for select to authenticated
  using (public.es_duenio());
create policy duenio_lee on public.auditoria for select to authenticated
  using (public.es_duenio());

-- Visitas, remitos y jornadas: el dueño todo; el empleado las suyas del día.
create policy duenio_o_propia_del_dia on public.visitas for select to authenticated
  using (
    public.es_duenio()
    or (public.es_empleado_activo() and usuario_id = auth.uid()
        and public.fecha_ar(created_at) = public.hoy_ar())
  );
create policy duenio_o_propio_del_dia on public.remitos for select to authenticated
  using (
    public.es_duenio()
    or (public.es_empleado_activo() and exists (
      select 1 from public.visitas v
      where v.id = visita_id and v.usuario_id = auth.uid()
        and public.fecha_ar(remitos.fecha) = public.hoy_ar()
    ))
  );
create policy duenio_o_propio_del_dia on public.remito_items for select to authenticated
  using (
    public.es_duenio()
    or (public.es_empleado_activo() and exists (
      select 1 from public.remitos r join public.visitas v on v.id = r.visita_id
      where r.id = remito_id and v.usuario_id = auth.uid()
        and public.fecha_ar(r.fecha) = public.hoy_ar()
    ))
  );
create policy duenio_o_propia on public.jornadas_camion for select to authenticated
  using (public.es_duenio() or (public.es_empleado_activo() and usuario_id = auth.uid()));

-- ─── Vistas del empleado (§6) ────────────────────────────────────────────────
-- Corren con permisos de su dueño (postgres) y filtran por usuario activo: así el empleado
-- ve solo estas columnas, sin acceso a las tablas.
create view public.v_tubo_publico
with (security_barrier = true)
as
select t.id, t.codigo, t.numero_grabado, g.nombre as gas, t.capacidad, t.estado,
       t.cliente_id, c.nombre as cliente_nombre, t.ph_vence
from public.tubos t
join public.tipos_gas g on g.id = t.gas_id
left join public.clientes c on c.id = t.cliente_id
where public.es_usuario_activo();

create view public.v_cliente_publico
with (security_barrier = true)
as
select c.id, c.nombre, c.direccion, c.telefono_e164, c.lat, c.lng,
       coalesce(array_agg(t.codigo order by t.codigo) filter (where t.id is not null), '{}')
         as tubos
from public.clientes c
left join public.tubos t on t.cliente_id = c.id and t.estado = 'cliente'
where c.activo and public.es_usuario_activo()
group by c.id;

revoke all on public.v_tubo_publico, public.v_cliente_publico from anon, public;
grant select on public.v_tubo_publico, public.v_cliente_publico to authenticated;
