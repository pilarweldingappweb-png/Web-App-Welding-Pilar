-- Datos de prueba (§12 y Plan de pruebas · Preparación).
-- Los usuarios de prueba se crean aparte con `node scripts/usuarios-prueba.ts` (usan la API de Auth).
-- Todo esto se borra con supabase/limpiar-datos-prueba.sql. Ids fijos para que los tests los encuentren.
-- Las fechas son relativas a hoy para que los avisos (prueba por vencer, tubo parado…) siempre aparezcan.

begin;

-- ─── Configuración ───────────────────────────────────────────────────────────
update public.negocio_config set
  nombre = 'Welding Pilar',
  periodo_alquiler_dias = 30,
  periodos_sin_cargo = 0,
  aviso_ph_dias = 60,
  umbral_parado_dias = 60,
  umbral_sin_movimiento_dias = 120,
  bloquear_entrega_ph_vencida = true
where id = 1;

-- ─── Gases y tarifas ─────────────────────────────────────────────────────────
insert into public.tipos_gas (id, nombre) values
  ('00000000-0000-4000-a000-000000000001', 'Argón'),
  ('00000000-0000-4000-a000-000000000002', 'Mix20'),
  ('00000000-0000-4000-a000-000000000003', 'CO₂'),
  ('00000000-0000-4000-a000-000000000004', 'Nitrógeno'),
  ('00000000-0000-4000-a000-000000000005', 'Oxígeno'),
  ('00000000-0000-4000-a000-000000000006', 'Acetileno')
on conflict (nombre) do nothing;

insert into public.tarifas (id, concepto, precio, vigente_desde) values
  ('00000000-0000-4000-a100-000000000001', 'alquiler_mes', 22680, '2026-01-01'),
  ('00000000-0000-4000-a100-000000000002', 'acarreo', 6440, '2026-01-01')
on conflict (id) do nothing;

-- ─── Clientes ────────────────────────────────────────────────────────────────
insert into public.clientes
  (id, nombre, razon_social, cuit, direccion, telefono_e164, contacto, lat, lng, paga_alquiler)
values
  ('00000000-0000-4000-b000-000000000001', 'GLO Industrial', 'GLO Industrial S.A.', '30-71234567-8',
   'Ruta 8 km 52, Pilar', '+5491150000001', 'Marcela', -34.4521, -58.9013, false),
  ('00000000-0000-4000-b000-000000000002', 'Herrería López', 'López Hnos. S.R.L.', '30-70987654-3',
   'Belgrano 1450, Pilar', '+5491150000002', 'Juan López', -34.4602, -58.9168, false),
  ('00000000-0000-4000-b000-000000000003', 'Taller Ruta 3', 'Taller Ruta 3 S.R.L.', '30-71111222-5',
   'Ruta 25 y Ruta 3, Pilar', '+5491150000003', 'Diego', -34.4705, -58.9301, true),
  ('00000000-0000-4000-b000-000000000004', 'Cervecería Sur', 'Cervecería Sur S.A.', '30-72222333-1',
   'Las Magnolias 820, Del Viso', '+5491150000004', 'Sofía', -34.4433, -58.7861, true)
on conflict (id) do nothing;

-- La condición de alquiler rige desde el 1/1/2026 (el trigger la dejó con fecha de hoy).
update public.clientes_alquiler_hist set desde = '2026-01-01'
where cliente_id in (
  '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-b000-000000000002',
  '00000000-0000-4000-b000-000000000003', '00000000-0000-4000-b000-000000000004'
);

-- ─── Tubos ───────────────────────────────────────────────────────────────────
-- 10 con etiqueta (patrón P + número grabado + WP) y 2 solo con número grabado.
-- ph_ultima: la prueba vence 5 años después.
insert into public.tubos
  (id, codigo, numero_grabado, gas_id, capacidad, material, anio_fabricacion, ph_ultima,
   estado, cliente_id, desde, created_at)
values
  -- 1 · lleno en el galpón
  ('00000000-0000-4000-c000-000000000001', 'P1130291WP', '1130291', '00000000-0000-4000-a000-000000000005',
   '6 m³', 'Acero', 2015, '2023-03-10', 'galpon_lleno', null, now() - interval '12 days', now() - interval '200 days'),
  -- 2 · lleno en el galpón
  ('00000000-0000-4000-c000-000000000002', 'P1110087WP', '1110087', '00000000-0000-4000-a000-000000000004',
   '6 m³', 'Acero', 2012, '2022-08-22', 'galpon_lleno', null, now() - interval '8 days', now() - interval '200 days'),
  -- 3 · en GLO hace 70 días (tubo parado; GLO no paga alquiler)
  ('00000000-0000-4000-c000-000000000003', 'P1120455WP', '1120455', '00000000-0000-4000-a000-000000000001',
   '10 m³', 'Acero', 2014, '2023-05-02', 'cliente', '00000000-0000-4000-b000-000000000001',
   now() - interval '70 days', now() - interval '200 days'),
  -- 4 · en Herrería López hace 10 días
  ('00000000-0000-4000-c000-000000000004', 'P1105512WP', '1105512', '00000000-0000-4000-a000-000000000003',
   '25 kg', 'Acero', 2011, '2024-01-15', 'cliente', '00000000-0000-4000-b000-000000000002',
   now() - interval '10 days', now() - interval '200 days'),
  -- 5 · en Taller Ruta 3 hace 25 días (paga alquiler)
  ('00000000-0000-4000-c000-000000000005', 'P1131002WP', '1131002', '00000000-0000-4000-a000-000000000002',
   '10 m³', 'Acero', 2016, '2024-06-20', 'cliente', '00000000-0000-4000-b000-000000000003',
   now() - interval '25 days', now() - interval '200 days'),
  -- 6 · en Cervecería Sur hace 40 días (paga alquiler: ya se cumplió un mes)
  ('00000000-0000-4000-c000-000000000006', 'P1131003WP', '1131003', '00000000-0000-4000-a000-000000000005',
   '6 m³', 'Acero', 2016, '2024-06-20', 'cliente', '00000000-0000-4000-b000-000000000004',
   now() - interval '40 days', now() - interval '200 days'),
  -- 7 · vacío en el galpón
  ('00000000-0000-4000-c000-000000000007', 'P1099871WP', '1099871', '00000000-0000-4000-a000-000000000006',
   '8 kg', 'Acero', 2010, '2022-11-30', 'galpon_vacio', null, now() - interval '5 days', now() - interval '200 days'),
  -- 8 · lleno; la prueba vence en 20 días
  ('00000000-0000-4000-c000-000000000008', 'P1140210WP', '1140210', '00000000-0000-4000-a000-000000000005',
   '6 m³', 'Acero', 2017, (public.hoy_ar() + 20 - interval '5 years')::date,
   'galpon_lleno', null, now() - interval '15 days', now() - interval '200 days'),
  -- 9 · lleno; la prueba ya venció
  ('00000000-0000-4000-c000-000000000009', 'P1088765WP', '1088765', '00000000-0000-4000-a000-000000000004',
   '6 m³', 'Acero', 2009, (public.hoy_ar() - 15 - interval '5 years')::date,
   'galpon_lleno', null, now() - interval '20 days', now() - interval '200 days'),
  -- 10 · lleno, sin movimientos hace 130 días
  ('00000000-0000-4000-c000-000000000010', 'P1077001WP', '1077001', '00000000-0000-4000-a000-000000000001',
   '10 m³', 'Acero', 2008, '2023-09-01', 'galpon_lleno', null, now() - interval '130 days', now() - interval '130 days'),
  -- 11 y 12 · solo número grabado (etiqueta perdida)
  ('00000000-0000-4000-c000-000000000011', '1150333', '1150333', '00000000-0000-4000-a000-000000000003',
   '25 kg', 'Acero', 2019, '2024-02-10', 'galpon_vacio', null, now() - interval '3 days', now() - interval '200 days'),
  ('00000000-0000-4000-c000-000000000012', '1150334', '1150334', '00000000-0000-4000-a000-000000000002',
   '10 m³', 'Acero', 2019, '2024-02-10', 'galpon_lleno', null, now() - interval '6 days', now() - interval '200 days')
on conflict (id) do nothing;

-- ─── Movimientos y estadías que explican el estado de cada tubo ──────────────
insert into public.movimientos (id, tubo_id, tipo, cliente_id, ocurrido_en, notas)
-- En el galpón, el último movimiento es el de su `desde` (así solo el tubo 10 queda «sin movimientos»).
select gen_random_uuid(), t.id, 'alta', null,
       case when t.estado = 'cliente' then t.created_at else t.desde end,
       'Carga inicial de prueba'
from public.tubos t
where t.id::text like '00000000-0000-4000-c000-%'
  and not exists (select 1 from public.movimientos m where m.tubo_id = t.id);

insert into public.movimientos (id, tubo_id, tipo, cliente_id, ocurrido_en)
values
  ('00000000-0000-4000-d000-000000000003', '00000000-0000-4000-c000-000000000003', 'entrega',
   '00000000-0000-4000-b000-000000000001', now() - interval '70 days'),
  ('00000000-0000-4000-d000-000000000004', '00000000-0000-4000-c000-000000000004', 'entrega',
   '00000000-0000-4000-b000-000000000002', now() - interval '10 days'),
  ('00000000-0000-4000-d000-000000000005', '00000000-0000-4000-c000-000000000005', 'entrega',
   '00000000-0000-4000-b000-000000000003', now() - interval '25 days'),
  ('00000000-0000-4000-d000-000000000006', '00000000-0000-4000-c000-000000000006', 'entrega',
   '00000000-0000-4000-b000-000000000004', now() - interval '40 days')
on conflict (id) do nothing;

insert into public.estadias (tubo_id, cliente_id, desde, periodos_sin_cargo, mov_entrega_id)
select m.tubo_id, m.cliente_id, public.fecha_ar(m.ocurrido_en), 0, m.id
from public.movimientos m
where m.id in (
  '00000000-0000-4000-d000-000000000003', '00000000-0000-4000-d000-000000000004',
  '00000000-0000-4000-d000-000000000005', '00000000-0000-4000-d000-000000000006'
)
and not exists (select 1 from public.estadias e where e.mov_entrega_id = m.id);

commit;
