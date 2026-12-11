-- Fase 1 · Permisos explícitos. Los proyectos nuevos de Supabase no dan permisos automáticos
-- sobre las tablas a los roles de la API: se otorgan acá y la RLS decide qué fila ve cada uno.

grant usage on schema public to authenticated, service_role;

-- Service role (solo servidor): todo.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;

-- Usuarios con sesión: pasan por la RLS (§7).
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Lo que nadie modifica desde el cliente (igual que 20261211120200_seguridad.sql).
revoke insert, update, delete, truncate on public.movimientos, public.auditoria,
  public.estadias, public.clientes_alquiler_hist, public.remitos, public.remito_items,
  public.pago_aplicaciones, public.pagos, public.visitas, public.jornadas_camion, public.profiles
  from authenticated;
revoke insert, update, delete on public.v_tubo_publico, public.v_cliente_publico,
  public.v_factura_estado, public.v_cliente_saldo from authenticated;
revoke usage, select on sequence public.remito_seq from authenticated;

-- Funciones internas: solo desde otras funciones.
revoke all on function public.aplicar_pago(uuid), public.reaplicar_cliente(uuid) from authenticated;
