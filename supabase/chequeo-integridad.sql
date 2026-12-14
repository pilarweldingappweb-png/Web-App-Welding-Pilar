-- Chequeo de integridad de tubos (QA 14/12). Solo lee: se puede correr cuando quieras en el editor SQL
-- de Supabase. Tiene que devolver 0 filas. La misma regla la corre `tests/integridad.ts`.
--
-- 1. Ningún tubo "en prueba" o "en recarga" sin una tanda abierta de ese tipo que lo tenga sin volver.
-- 2. Ningún tubo cuyo estado no coincida con su último movimiento (alta y ajuste valen para cualquier estado).

with ultimo as (
  select distinct on (m.tubo_id) m.tubo_id, m.tipo
  from public.movimientos m
  order by m.tubo_id, m.ocurrido_en desc, m.created_at desc
)
select t.codigo, t.estado::text as estado, null::text as ultimo_movimiento,
       'Está en ' || t.estado::text || ' pero no está en ninguna tanda abierta' as problema
from public.tubos t
where t.estado in ('prueba', 'recarga')
  and not exists (
    select 1 from public.tanda_items ti
    join public.tandas ta on ta.id = ti.tanda_id
    where ti.tubo_id = t.id and ti.volvio_en is null and ta.estado <> 'volvio' and ta.tipo::text = t.estado::text
  )
union all
select t.codigo, t.estado::text, u.tipo::text,
       'El estado no coincide con el último movimiento' as problema
from public.tubos t
join ultimo u on u.tubo_id = t.id
where not (
  u.tipo in ('alta', 'ajuste')
  or (u.tipo = 'entrega' and t.estado = 'cliente')
  or (u.tipo = 'retiro' and t.estado in ('camion', 'galpon_vacio'))
  or (u.tipo = 'carga_camion' and t.estado = 'camion')
  or (u.tipo = 'descarga_camion' and t.estado in ('galpon_lleno', 'galpon_vacio'))
  or (u.tipo = 'envio_recarga' and t.estado = 'recarga')
  or (u.tipo = 'vuelta_recarga' and t.estado = 'galpon_lleno')
  or (u.tipo = 'envio_prueba' and t.estado = 'prueba')
  or (u.tipo = 'vuelta_prueba' and t.estado = 'galpon_vacio')
  or (u.tipo = 'baja' and t.estado = 'baja')
)
union all
select t.codigo, t.estado::text, null, 'No tiene ningún movimiento' as problema
from public.tubos t
where not exists (select 1 from public.movimientos m where m.tubo_id = t.id)
order by 1;
