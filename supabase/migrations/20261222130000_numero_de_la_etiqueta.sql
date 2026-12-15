-- El dueño confirmó (15/12) que el número de la etiqueta (`1383626WP`) es el número grabado en el metal.
-- Escaneado el código sin P, también encuentra el tubo por su número grabado.
create or replace function public.buscar_tubo(p_texto text)
returns setof public.v_tubo_publico
language sql
stable
set search_path = ''
as $$
  with t as (select upper(regexp_replace(coalesce(p_texto, ''), '\s', '', 'g')) as txt),
  n as (select txt, substring(txt from '^P?([0-9]+)(?:WP)?$') as num from t)
  select v.*
  from public.v_tubo_publico v, n
  where n.txt <> ''
    and (
      upper(v.codigo) = n.txt
      or v.numero_grabado = n.txt
      or (n.num is not null and upper(v.codigo) in ('P' || n.num || 'WP', n.num || 'WP'))
      or (n.txt ~ '^P?[0-9]+WP$' and v.numero_grabado = n.num)
    )
  order by (upper(v.codigo) = n.txt) desc, v.codigo
  limit 5
$$;
