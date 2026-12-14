-- avisos_vistos se creó sin permiso de tabla para los usuarios (este proyecto no lo da por defecto, ver
-- 20261211120600_permisos.sql). La RLS "cada uno lo suyo" sigue siendo la barrera.
grant select, insert, update, delete on public.avisos_vistos to authenticated;
