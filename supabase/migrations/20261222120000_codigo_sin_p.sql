-- Etiquetas reales (15/12): las imprime la empresa que carga el gas y dicen `1383626WP`, sin la `P`
-- adelante del patrón observado en §1 (`P1130291WP`). La búsqueda acepta las dos formas: escrito solo el
-- número, con o sin `P`, encuentra el tubo de cualquiera de los dos códigos.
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
      or (n.txt ~ '^P[0-9]+WP$' and v.numero_grabado = n.num)
    )
  order by (upper(v.codigo) = n.txt) desc, v.codigo
  limit 5
$$;
