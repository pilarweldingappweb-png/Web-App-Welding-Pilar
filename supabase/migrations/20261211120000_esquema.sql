-- Fase 1 · Esquema base (§6).
-- Todas las tablas: id uuid, created_at y created_by donde aplica. Montos numeric(12,2).
-- Fechas de negocio como date en hora de Argentina.

-- ─── Enums ───────────────────────────────────────────────────────────────────
create type public.rol_usuario as enum ('duenio', 'empleado');
create type public.estado_tubo as enum
  ('galpon_lleno', 'galpon_vacio', 'cliente', 'camion', 'recarga', 'prueba', 'baja');
create type public.tipo_movimiento as enum
  ('alta', 'entrega', 'retiro', 'carga_camion', 'descarga_camion',
   'envio_recarga', 'vuelta_recarga', 'envio_prueba', 'vuelta_prueba', 'baja', 'ajuste');
create type public.medio_pago as enum ('efectivo', 'transferencia', 'cheque', 'otro');
create type public.estado_pago as enum ('confirmado', 'a_confirmar', 'rechazado', 'anulado');
create type public.tipo_tanda as enum ('recarga', 'prueba');

-- ─── Fecha de negocio ────────────────────────────────────────────────────────
-- Día en Argentina de un instante (§8.2: una entrega a las 23:50 cuenta ese día).
create function public.fecha_ar(p_instante timestamptz)
returns date
language sql
immutable
set search_path = ''
as $$
  select (p_instante at time zone 'America/Argentina/Buenos_Aires')::date
$$;

create function public.hoy_ar()
returns date
language sql
stable
set search_path = ''
as $$
  select public.fecha_ar(now())
$$;

-- ─── Configuración (una sola fila) ───────────────────────────────────────────
create table public.negocio_config (
  id int primary key default 1 check (id = 1),
  nombre text not null default 'Welding Pilar',
  logo_path text,
  telefono text,
  periodo_alquiler_dias int not null default 30 check (periodo_alquiler_dias > 0),
  periodos_sin_cargo int not null default 0 check (periodos_sin_cargo >= 0),
  aviso_ph_dias int not null default 60 check (aviso_ph_dias >= 0),
  umbral_parado_dias int not null default 60 check (umbral_parado_dias > 0),
  umbral_sin_movimiento_dias int not null default 120 check (umbral_sin_movimiento_dias > 0),
  bloquear_entrega_ph_vencida bool not null default true,
  updated_at timestamptz not null default now()
);
insert into public.negocio_config (id) values (1);

-- ─── Usuarios ────────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null,
  -- Usuario sin mail del empleado (§8.10). null para el dueño.
  usuario text unique,
  rol public.rol_usuario not null,
  activo bool not null default true,
  created_at timestamptz not null default now()
);

-- ─── Gases y tarifas ─────────────────────────────────────────────────────────
create table public.tipos_gas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  activo bool not null default true,
  created_at timestamptz not null default now()
);

create table public.tarifas (
  id uuid primary key default gen_random_uuid(),
  concepto text not null check (concepto in ('alquiler_mes', 'acarreo')),
  gas_id uuid references public.tipos_gas (id),
  capacidad text,
  precio numeric(12, 2) not null check (precio >= 0),
  vigente_desde date not null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
create index tarifas_concepto_idx on public.tarifas (concepto, vigente_desde desc);

-- ─── Clientes ────────────────────────────────────────────────────────────────
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  razon_social text,
  cuit text,
  direccion text,
  telefono_e164 text,
  contacto text,
  lat double precision,
  lng double precision,
  paga_alquiler bool not null default false,
  alquiler_mes_propio numeric(12, 2) check (alquiler_mes_propio >= 0),
  notas text,
  activo bool not null default true,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
create index clientes_nombre_idx on public.clientes (lower(nombre));

-- Una fila por cada cambio de la condición de alquiler (la llena un trigger).
create table public.clientes_alquiler_hist (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  paga_alquiler bool not null,
  alquiler_mes_propio numeric(12, 2),
  desde date not null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  unique (cliente_id, desde)
);

-- ─── Tubos ───────────────────────────────────────────────────────────────────
create table public.tubos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  numero_grabado text,
  gas_id uuid not null references public.tipos_gas (id),
  capacidad text,
  material text,
  anio_fabricacion int check (anio_fabricacion between 1900 and 2100),
  ph_ultima date,
  ph_vence date generated always as ((ph_ultima + interval '5 years')::date) stored,
  estado public.estado_tubo not null default 'galpon_lleno',
  cliente_id uuid references public.clientes (id),
  desde timestamptz not null default now(),
  certificado_path text,
  motivo_baja text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  constraint tubos_cliente_estado check ((estado = 'cliente') = (cliente_id is not null))
);
create index tubos_numero_grabado_idx on public.tubos (numero_grabado);
create index tubos_estado_idx on public.tubos (estado);
create index tubos_cliente_idx on public.tubos (cliente_id);
create index tubos_ph_vence_idx on public.tubos (ph_vence);

-- ─── Visitas y movimientos ───────────────────────────────────────────────────
create table public.visitas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id),
  usuario_id uuid references auth.users (id) on delete set null,
  abierta bool not null default true,
  lat double precision,
  lng double precision,
  precision_m double precision,
  firma_path text,
  firmante text,
  cerrada_en timestamptz,
  created_at timestamptz not null default now()
);
create index visitas_usuario_idx on public.visitas (usuario_id, created_at desc);

create table public.tandas (
  id uuid primary key default gen_random_uuid(),
  tipo public.tipo_tanda not null,
  destino text,
  salida date not null default public.hoy_ar(),
  vuelta_estimada date,
  cerrada bool not null default false,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);

create table public.tanda_items (
  id uuid primary key default gen_random_uuid(),
  tanda_id uuid not null references public.tandas (id) on delete cascade,
  tubo_id uuid not null references public.tubos (id),
  volvio_en timestamptz,
  created_at timestamptz not null default now(),
  unique (tanda_id, tubo_id)
);

-- Solo inserción: nunca update ni delete (§6, §7).
create table public.movimientos (
  id uuid primary key default gen_random_uuid(),
  tubo_id uuid not null references public.tubos (id),
  tipo public.tipo_movimiento not null,
  cliente_id uuid references public.clientes (id),
  visita_id uuid references public.visitas (id),
  tanda_id uuid references public.tandas (id),
  usuario_id uuid references auth.users (id) on delete set null,
  ocurrido_en timestamptz not null default now(),
  lat double precision,
  lng double precision,
  precision_m double precision,
  notas text,
  idempotency_key uuid unique,
  created_at timestamptz not null default now()
);
create index movimientos_tubo_idx on public.movimientos (tubo_id, ocurrido_en desc);
create index movimientos_visita_idx on public.movimientos (visita_id);
create index movimientos_tipo_fecha_idx on public.movimientos (tipo, ocurrido_en);

-- Se abre en la entrega y se cierra en el retiro.
create table public.estadias (
  id uuid primary key default gen_random_uuid(),
  tubo_id uuid not null references public.tubos (id),
  cliente_id uuid not null references public.clientes (id),
  desde date not null,
  hasta date,
  periodos_sin_cargo int not null default 0,
  mov_entrega_id uuid references public.movimientos (id),
  mov_retiro_id uuid references public.movimientos (id),
  created_at timestamptz not null default now(),
  check (hasta is null or hasta >= desde)
);
-- Un tubo tiene a lo sumo una estadía abierta.
create unique index estadias_abierta_unica on public.estadias (tubo_id) where hasta is null;
create index estadias_cliente_idx on public.estadias (cliente_id);

-- ─── Remitos ─────────────────────────────────────────────────────────────────
create sequence public.remito_seq start 1;

create table public.remitos (
  id uuid primary key default gen_random_uuid(),
  numero bigint not null unique default nextval('public.remito_seq'),
  visita_id uuid not null unique references public.visitas (id),
  cliente_id uuid not null references public.clientes (id),
  fecha timestamptz not null default now(),
  pdf_path text,
  -- 32 caracteres aleatorios para el link público /r/[token].
  token text not null unique,
  created_at timestamptz not null default now()
);
alter sequence public.remito_seq owned by public.remitos.numero;

create table public.remito_items (
  id uuid primary key default gen_random_uuid(),
  remito_id uuid not null references public.remitos (id) on delete cascade,
  tubo_id uuid not null references public.tubos (id),
  accion text not null check (accion in ('entregado', 'retirado'))
);
create index remito_items_remito_idx on public.remito_items (remito_id);

-- ─── Camión, pedidos y recorrido ─────────────────────────────────────────────
create table public.jornadas_camion (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid references auth.users (id) on delete set null,
  fecha date not null default public.hoy_ar(),
  cerrada bool not null default false,
  faltantes jsonb,
  created_at timestamptz not null default now()
);
create unique index jornadas_abierta_unica
  on public.jornadas_camion (usuario_id, fecha) where not cerrada;

create table public.pedidos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id),
  tipo text not null check (tipo in ('retiro', 'entrega')),
  cantidad int not null default 1 check (cantidad > 0),
  nota text,
  fecha date not null default public.hoy_ar(),
  hecho bool not null default false,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);

create table public.paradas (
  id uuid primary key default gen_random_uuid(),
  fecha date not null default public.hoy_ar(),
  orden int not null default 0,
  cliente_id uuid references public.clientes (id),
  destino text,
  pedido_id uuid references public.pedidos (id) on delete set null,
  hecha bool not null default false,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  check (cliente_id is not null or destino is not null)
);
create index paradas_fecha_idx on public.paradas (fecha, orden);

-- ─── Cuenta corriente ────────────────────────────────────────────────────────
create table public.facturas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id),
  numero text not null,
  fecha date not null,
  vencimiento date,
  importe numeric(12, 2) not null check (importe > 0),
  periodo text,
  archivo_path text,
  notas text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  unique (cliente_id, numero)
);
create index facturas_cliente_fecha_idx on public.facturas (cliente_id, fecha);

create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id),
  fecha date not null default public.hoy_ar(),
  importe numeric(12, 2) not null check (importe > 0),
  medio public.medio_pago not null,
  cheque_fecha_cobro date,
  comprobante_path text,
  estado public.estado_pago not null,
  factura_elegida_id uuid references public.facturas (id),
  confirmado_por uuid references auth.users (id) on delete set null,
  confirmado_en timestamptz,
  motivo text,
  -- Reintentos sin duplicar (§11).
  idempotency_key uuid unique,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
create index pagos_cliente_idx on public.pagos (cliente_id, fecha);
create index pagos_estado_idx on public.pagos (estado);

create table public.pago_aplicaciones (
  id uuid primary key default gen_random_uuid(),
  pago_id uuid not null references public.pagos (id) on delete cascade,
  factura_id uuid not null references public.facturas (id) on delete cascade,
  importe numeric(12, 2) not null check (importe > 0),
  created_at timestamptz not null default now()
);
create index pago_aplicaciones_factura_idx on public.pago_aplicaciones (factura_id);
create index pago_aplicaciones_pago_idx on public.pago_aplicaciones (pago_id);

-- ─── Auditoría ───────────────────────────────────────────────────────────────
create table public.auditoria (
  id uuid primary key default gen_random_uuid(),
  tabla text not null,
  registro_id uuid,
  accion text not null,
  antes jsonb,
  despues jsonb,
  usuario_id uuid,
  motivo text,
  created_at timestamptz not null default now()
);
create index auditoria_registro_idx on public.auditoria (tabla, registro_id);
