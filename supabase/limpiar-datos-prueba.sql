-- Borra todos los datos y usuarios de prueba (§ Base de datos en CLAUDE.md, prueba 10.10).
-- ¡Borra TODO lo cargado en tubos, clientes, movimientos y cuenta corriente!
-- Usarlo solo antes de cargar los datos reales. Se corre a mano en el SQL Editor de Supabase.
-- Los archivos de Storage no se pueden borrar por SQL: vaciá los buckets desde el panel
-- (firmas, remitos, facturas, comprobantes, certificados).

begin;

truncate table
  public.pago_aplicaciones, public.pagos, public.facturas,
  public.remito_items, public.remitos,
  public.estadias, public.movimientos, public.visitas,
  public.tanda_items, public.tandas, public.jornadas_camion,
  public.paradas, public.pedidos,
  public.tubos_de_clientes, public.tubos, public.clientes_alquiler_hist, public.clientes,
  public.auditoria, public.errores_app
restart identity cascade;

alter sequence public.remito_seq restart with 1;

-- Usuarios de prueba: los marcados con app_metadata.prueba = true (scripts/usuarios-prueba.ts)
-- y todos los usuarios sin mail creados hasta ahora (los reales se crean después, prueba 10.11).
delete from auth.users
where raw_app_meta_data ->> 'prueba' = 'true'
   or email like '%@usuarios.weldingpilar.com.ar';

-- Gases, tarifas y configuración son los reales: quedan. Revisalos en Configuración.

commit;
