/**
 * Datos de prueba con ids fijos (los mismos de supabase/seed.sql) que se cargan al empezar los tests y se
 * borran al terminar. Desde el 14/12/2026 la base tiene los clientes reales: la semilla ya no queda cargada,
 * solo existe mientras corren los tests (Playwright `globalSetup` y Vitest RLS `globalSetup`).
 * Nunca toca un cliente o tubo que no sea de estos ids.
 */
import { createClient } from "@supabase/supabase-js";
import { formatInTimeZone } from "date-fns-tz";
import type { Database } from "@/lib/supabase/tipos";

const ZONA = "America/Argentina/Buenos_Aires";
const DIA = 86_400_000;

const GAS = {
  argon: "00000000-0000-4000-a000-000000000001",
  mix20: "00000000-0000-4000-a000-000000000002",
  co2: "00000000-0000-4000-a000-000000000003",
  nitrogeno: "00000000-0000-4000-a000-000000000004",
  oxigeno: "00000000-0000-4000-a000-000000000005",
  acetileno: "00000000-0000-4000-a000-000000000006",
};

const cliente = (n: number) => `00000000-0000-4000-b000-00000000000${n}`;
const tubo = (n: number) => `00000000-0000-4000-c000-0000000000${String(n).padStart(2, "0")}`;

export const CLIENTES_SEMILLA = [1, 2, 3, 4].map(cliente);
export const TUBOS_SEMILLA = Array.from({ length: 12 }, (_, i) => tubo(i + 1));

function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !clave) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local");
  return createClient<Database>(url, clave, { auth: { persistSession: false, autoRefreshToken: false } });
}

function revisar(paso: string, error: { message: string } | null) {
  if (error) throw new Error(`Semilla de prueba · ${paso}: ${error.message}`);
}

const fechaAr = (ms: number) => formatInTimeZone(new Date(ms), ZONA, "yyyy-MM-dd");
/** Fecha de hoy en Argentina corrida `dias` días y 5 años para atrás (vencimiento de la prueba hidráulica). */
const phQueVence = (dias: number) => {
  const [a, m, d] = fechaAr(Date.now() + dias * DIA).split("-").map(Number) as [number, number, number];
  return `${a - 5}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

export async function cargarSemilla(): Promise<void> {
  const db = admin();
  const ahora = Date.now();
  const hace = (dias: number) => new Date(ahora - dias * DIA).toISOString();

  revisar(
    "clientes",
    (
      await db.from("clientes").upsert(
        [
          { id: cliente(1), nombre: "GLO Industrial", razon_social: "GLO Industrial S.A.", cuit: "30-71234567-8", direccion: "Ruta 8 km 52, Pilar", telefono_e164: "+5491150000001", contacto: "Marcela", lat: -34.4521, lng: -58.9013, paga_alquiler: false },
          { id: cliente(2), nombre: "Herrería López", razon_social: "López Hnos. S.R.L.", cuit: "30-70987654-3", direccion: "Belgrano 1450, Pilar", telefono_e164: "+5491150000002", contacto: "Juan López", lat: -34.4602, lng: -58.9168, paga_alquiler: false },
          { id: cliente(3), nombre: "Taller Ruta 3", razon_social: "Taller Ruta 3 S.R.L.", cuit: "30-71111222-5", direccion: "Ruta 25 y Ruta 3, Pilar", telefono_e164: "+5491150000003", contacto: "Diego", lat: -34.4705, lng: -58.9301, paga_alquiler: true },
          { id: cliente(4), nombre: "Cervecería Sur", razon_social: "Cervecería Sur S.A.", cuit: "30-72222333-1", direccion: "Las Magnolias 820, Del Viso", telefono_e164: "+5491150000004", contacto: "Sofía", lat: -34.4433, lng: -58.7861, paga_alquiler: true },
        ],
        { onConflict: "id", ignoreDuplicates: true },
      )
    ).error,
  );
  // La condición de alquiler rige desde el 1/1/2026 (el trigger la deja con fecha de hoy).
  revisar("alquiler", (await db.from("clientes_alquiler_hist").update({ desde: "2026-01-01" }).in("cliente_id", CLIENTES_SEMILLA)).error);

  type Tubo = Database["public"]["Tables"]["tubos"]["Insert"];
  const t = (n: number, codigo: string, grabado: string, gas: string, capacidad: string, anio: number, ph: string, estado: Tubo["estado"], clienteN: number | null, desdeDias: number, creadoDias = 200): Tubo => ({
    id: tubo(n), codigo, numero_grabado: grabado, gas_id: gas, capacidad, material: "Acero", anio_fabricacion: anio, ph_ultima: ph,
    estado, cliente_id: clienteN ? cliente(clienteN) : null, desde: hace(desdeDias), created_at: hace(creadoDias),
  });
  const tubos: Tubo[] = [
    t(1, "P1130291WP", "1130291", GAS.oxigeno, "6 m³", 2015, "2023-03-10", "galpon_lleno", null, 12),
    t(2, "P1110087WP", "1110087", GAS.nitrogeno, "6 m³", 2012, "2022-08-22", "galpon_lleno", null, 8),
    t(3, "P1120455WP", "1120455", GAS.argon, "10 m³", 2014, "2023-05-02", "cliente", 1, 70),
    t(4, "P1105512WP", "1105512", GAS.co2, "25 kg", 2011, "2024-01-15", "cliente", 2, 10),
    t(5, "P1131002WP", "1131002", GAS.mix20, "10 m³", 2016, "2024-06-20", "cliente", 3, 25),
    t(6, "P1131003WP", "1131003", GAS.oxigeno, "6 m³", 2016, "2024-06-20", "cliente", 4, 40),
    t(7, "P1099871WP", "1099871", GAS.acetileno, "8 kg", 2010, "2022-11-30", "galpon_vacio", null, 5),
    t(8, "P1140210WP", "1140210", GAS.oxigeno, "6 m³", 2017, phQueVence(20), "galpon_lleno", null, 15),
    t(9, "P1088765WP", "1088765", GAS.nitrogeno, "6 m³", 2009, phQueVence(-15), "galpon_lleno", null, 20),
    t(10, "P1077001WP", "1077001", GAS.argon, "10 m³", 2008, "2023-09-01", "galpon_lleno", null, 130, 130),
    t(11, "1150333", "1150333", GAS.co2, "25 kg", 2019, "2024-02-10", "galpon_vacio", null, 3),
    t(12, "1150334", "1150334", GAS.mix20, "10 m³", 2019, "2024-02-10", "galpon_lleno", null, 6),
  ];
  revisar("tubos", (await db.from("tubos").upsert(tubos, { onConflict: "id", ignoreDuplicates: true })).error);

  // Movimientos que explican el estado: alta (en el galpón, el de su `desde`) y entrega a los que están en un cliente.
  const { data: conMov, error: e1 } = await db.from("movimientos").select("tubo_id").in("tubo_id", TUBOS_SEMILLA);
  revisar("movimientos (leer)", e1);
  const yaTienen = new Set((conMov ?? []).map((m) => m.tubo_id));
  const altas = tubos
    .filter((x) => !yaTienen.has(x.id!))
    .map((x) => ({ tubo_id: x.id!, tipo: "alta" as const, cliente_id: null, ocurrido_en: x.estado === "cliente" ? x.created_at! : x.desde!, notas: "Carga inicial de prueba" }));
  if (altas.length) revisar("altas", (await db.from("movimientos").insert(altas)).error);

  const entregas = [
    { id: "00000000-0000-4000-d000-000000000003", tubo_id: tubo(3), cliente_id: cliente(1), dias: 70 },
    { id: "00000000-0000-4000-d000-000000000004", tubo_id: tubo(4), cliente_id: cliente(2), dias: 10 },
    { id: "00000000-0000-4000-d000-000000000005", tubo_id: tubo(5), cliente_id: cliente(3), dias: 25 },
    { id: "00000000-0000-4000-d000-000000000006", tubo_id: tubo(6), cliente_id: cliente(4), dias: 40 },
  ];
  revisar(
    "entregas",
    (await db.from("movimientos").upsert(entregas.map((m) => ({ id: m.id, tubo_id: m.tubo_id, tipo: "entrega" as const, cliente_id: m.cliente_id, ocurrido_en: hace(m.dias) })), { onConflict: "id", ignoreDuplicates: true })).error,
  );
  const { data: estadias, error: e2 } = await db.from("estadias").select("mov_entrega_id").in("mov_entrega_id", entregas.map((m) => m.id));
  revisar("estadías (leer)", e2);
  const conEstadia = new Set((estadias ?? []).map((e) => e.mov_entrega_id));
  const faltan = entregas.filter((m) => !conEstadia.has(m.id));
  if (faltan.length)
    revisar(
      "estadías",
      (await db.from("estadias").insert(faltan.map((m) => ({ tubo_id: m.tubo_id, cliente_id: m.cliente_id, desde: fechaAr(ahora - m.dias * DIA), periodos_sin_cargo: 0, mov_entrega_id: m.id })))).error,
    );
}

/** Borra la semilla y todo lo que los tests le colgaron (movimientos, remitos, facturas, paradas…). */
export async function borrarSemilla(): Promise<void> {
  const db = admin();
  const C = CLIENTES_SEMILLA;
  const T = TUBOS_SEMILLA;
  const { data: visitas } = await db.from("visitas").select("id").in("cliente_id", C);
  const V = (visitas ?? []).map((v) => v.id);
  const pasos: [string, () => PromiseLike<{ error: { message: string } | null }>][] = [
    ["pagos", () => db.from("pagos").delete().in("cliente_id", C)],
    ["facturas", () => db.from("facturas").delete().in("cliente_id", C)],
    ["ítems de remito", () => db.from("remito_items").delete().in("tubo_id", T)],
    ["remitos", () => db.from("remitos").delete().in("cliente_id", C)],
    ["paradas", () => db.from("paradas").delete().in("cliente_id", C)],
    ["pedidos", () => db.from("pedidos").delete().in("cliente_id", C)],
    ["estadías por tubo", () => db.from("estadias").delete().in("tubo_id", T)],
    ["estadías por cliente", () => db.from("estadias").delete().in("cliente_id", C)],
    ["ítems de tanda", () => db.from("tanda_items").delete().in("tubo_id", T)],
    ["movimientos por tubo", () => db.from("movimientos").delete().in("tubo_id", T)],
    ["movimientos por cliente", () => db.from("movimientos").delete().in("cliente_id", C)],
    ["movimientos por visita", () => db.from("movimientos").delete().in("visita_id", V)],
    ["visitas", () => db.from("visitas").delete().in("cliente_id", C)],
    ["tubos", () => db.from("tubos").delete().in("id", T)],
    ["alquiler", () => db.from("clientes_alquiler_hist").delete().in("cliente_id", C)],
    ["clientes", () => db.from("clientes").delete().in("id", C)],
  ];
  for (const [paso, borrar] of pasos) revisar(`borrar ${paso}`, (await borrar()).error);
}
