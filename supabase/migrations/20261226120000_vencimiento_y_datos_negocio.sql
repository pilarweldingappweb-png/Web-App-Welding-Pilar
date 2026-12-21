-- Test de aceptación 20/12/2026.
-- A-02: la deuda vencida dependía de cargar "Vence" a mano en cada factura; sin ese dato nunca avisaba.
--       Ahora una factura sin vencimiento vence a los `dias_vencimiento_factura` días de su fecha
--       (30 por defecto [CONFIRMAR], se cambia en Configuración → Avisos; 0 = sin vencimiento automático).
-- A-07: dirección y CUIT del negocio, opcionales, para el remito.

alter table public.negocio_config
  add column dias_vencimiento_factura int not null default 30
    check (dias_vencimiento_factura between 0 and 365),
  add column direccion text check (direccion is null or char_length(direccion) <= 120),
  add column cuit text check (cuit is null or char_length(cuit) <= 20);

-- Vencimiento por defecto al cargar la factura (por cualquier camino: formulario, "Compartir" o importación).
create function public.facturas_vencimiento_por_defecto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dias int;
begin
  if new.vencimiento is null and new.fecha is not null then
    select dias_vencimiento_factura into v_dias from public.negocio_config where id = 1;
    if coalesce(v_dias, 0) > 0 then
      new.vencimiento := new.fecha + v_dias;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.facturas_vencimiento_por_defecto() from public, anon, authenticated;

create trigger facturas_vencimiento_por_defecto
before insert on public.facturas
for each row execute function public.facturas_vencimiento_por_defecto();

-- Remito: suma dirección y CUIT del negocio (si están cargados).
create or replace function public.datos_remito(p_remito uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', r.id,
    'numero', r.numero,
    'token', r.token,
    'fecha', r.fecha,
    'pdf_path', r.pdf_path,
    'visita_id', v.id,
    'firmante', v.firmante,
    'firma_path', v.firma_path,
    'lat', v.lat,
    'lng', v.lng,
    'cliente', jsonb_build_object(
      'id', c.id, 'nombre', c.nombre, 'razon_social', c.razon_social, 'cuit', c.cuit,
      'direccion', c.direccion, 'telefono_e164', c.telefono_e164
    ),
    'negocio', (select jsonb_build_object('nombre', n.nombre, 'telefono', n.telefono, 'direccion', n.direccion, 'cuit', n.cuit)
                from public.negocio_config n where n.id = 1),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'codigo', t.codigo, 'gas', g.nombre, 'capacidad', t.capacidad, 'accion', ri.accion
      ) order by ri.accion, t.codigo)
      from public.remito_items ri
      join public.tubos t on t.id = ri.tubo_id
      join public.tipos_gas g on g.id = t.gas_id
      where ri.remito_id = r.id
    ), '[]'::jsonb)
  )
  from public.remitos r
  join public.visitas v on v.id = r.visita_id
  join public.clientes c on c.id = r.cliente_id
  where r.id = p_remito
$$;

revoke all on function public.datos_remito(uuid) from public, anon, authenticated;
grant execute on function public.datos_remito(uuid) to service_role;
