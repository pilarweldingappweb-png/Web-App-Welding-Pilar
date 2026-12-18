-- Rediseño 18/12, bugs: un cliente quedó ubicado en Florianópolis (Brasil) por el GPS del celular en su primera
-- entrega. La ubicación de un cliente tiene que estar en Argentina: si llega una de afuera (GPS, mapa o
-- importación), se ignora y queda la que tenía. El movimiento sigue guardando el GPS tal cual (es constancia).

create function public.dentro_de_argentina(p_lat double precision, p_lng double precision)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_lat between -55.1 and -21.7 and p_lng between -73.6 and -53.6;
$$;

create function public.clientes_ubicacion_en_argentina()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.lat is not null and new.lng is not null and not public.dentro_de_argentina(new.lat, new.lng) then
    if tg_op = 'UPDATE' then
      new.lat := old.lat;
      new.lng := old.lng;
    else
      new.lat := null;
      new.lng := null;
    end if;
  end if;
  return new;
end;
$$;

create trigger clientes_ubicacion_en_argentina
  before insert or update of lat, lng on public.clientes
  for each row execute function public.clientes_ubicacion_en_argentina();

revoke all on function public.clientes_ubicacion_en_argentina() from public, anon, authenticated;
revoke all on function public.dentro_de_argentina(double precision, double precision) from public, anon;
grant execute on function public.dentro_de_argentina(double precision, double precision) to authenticated, service_role;
