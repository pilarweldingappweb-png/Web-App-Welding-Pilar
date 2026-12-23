/**
 * Datos QA-TEST para probar EN PRODUCCIÓN sin tocar nada real (testeo final, 18/12/2026).
 *
 * - Clientes: nombre "QA-TEST Cliente N" (y notas "QA-TEST").
 * - Tubos: número grabado 9990001–9990099, código "99900NNWP" (como las etiquetas reales sin P).
 * - Facturas, pagos, tandas y paradas: siempre colgados de un cliente o tubo QA-TEST, con nota "QA-TEST".
 * - Usuario "QA-TEST Empleado" (usuario `qa-test-empleado`).
 *
 * `borrarQaTest()` borra TODO lo que cuelga de esos clientes, tubos y usuario, y solo eso. Cada alta y cada
 * borrado queda en el registro (`REGISTRO`) con la hora. `contarQaTest()` confirma que no quedó nada.
 */
import { execSync } from "node:child_process";
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { formatInTimeZone } from "date-fns-tz";
import type { Database } from "@/lib/supabase/tipos";

export const PREFIJO = "QA-TEST";
export const NOTA = "QA-TEST";
export const REGISTRO = ".qa-prod/registro.jsonl";
export const EMPLEADO_QA = { usuario: "qa-test-empleado", nombre: "QA-TEST Empleado" } as const;
/** Dominio de los usuarios sin mail (lib/acceso.ts). */
const DOMINIO = "usuarios.weldingpilar.com.ar";

const ZONA = "America/Argentina/Buenos_Aires";
const DIA = 86_400_000;
export const GAS = {
  argon: "00000000-0000-4000-a000-000000000001",
  mix20: "00000000-0000-4000-a000-000000000002",
  co2: "00000000-0000-4000-a000-000000000003",
  nitrogeno: "00000000-0000-4000-a000-000000000004",
  oxigeno: "00000000-0000-4000-a000-000000000005",
  acetileno: "00000000-0000-4000-a000-000000000006",
} as const;

export const NUMERO_MIN = 9990001;
export const NUMERO_MAX = 9990099;
export const numero = (n: number) => String(NUMERO_MIN - 1 + n);
export const codigo = (n: number) => `${numero(n)}WP`;

export type Db = ReturnType<typeof admin>;

export function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !clave) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local");
  return createClient<Database>(url, clave, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function anotar(accion: "creado" | "modificado" | "borrado" | "nota", que: string, detalle?: unknown): void {
  mkdirSync(dirname(REGISTRO), { recursive: true });
  appendFileSync(REGISTRO, `${JSON.stringify({ hora: new Date().toISOString(), accion, que, detalle })}\n`);
}

function revisar(paso: string, error: { message: string } | null) {
  if (error) throw new Error(`QA-TEST · ${paso}: ${error.message}`);
}

const fechaAr = (ms: number) => formatInTimeZone(new Date(ms), ZONA, "yyyy-MM-dd");
/** Última prueba hidráulica para que venza dentro de `dias` días (vence a los 5 años). */
export const phQueVence = (dias: number) => {
  const [a, m, d] = fechaAr(Date.now() + dias * DIA).split("-").map(Number) as [number, number, number];
  return `${a - 5}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

/** Escenario fijo: qué tubo está dónde al empezar. */
export const ESCENARIO = {
  clientes: [
    { n: 1, nombre: "QA-TEST Cliente 1", paga: false, lat: -34.4521, lng: -58.9013, direccion: "QA-TEST Ruta 8 km 52, Pilar", tel: "+5491150009001" },
    { n: 2, nombre: "QA-TEST Cliente 2", paga: true, lat: -34.4602, lng: -58.9168, direccion: "QA-TEST Belgrano 1450, Pilar", tel: "+5491150009002" },
    { n: 3, nombre: "QA-TEST Cliente 3 sin ubicación", paga: true, lat: null, lng: null, direccion: null, tel: null },
    { n: 4, nombre: "QA-TEST Cliente 4", paga: false, lat: -34.4705, lng: -58.9301, direccion: "QA-TEST Ruta 25 y Ruta 3, Pilar", tel: "+5491150009004" },
    {
      n: 5,
      nombre: "QA-TEST Cliente 5 Metalúrgica y Tornería Hermanos Fernández con nombre larguísimo S.R.L.",
      paga: true,
      lat: -34.4433,
      lng: -58.7861,
      direccion: "QA-TEST Avenida Presidente Juan Domingo Perón 12345, Parque Industrial Pilar",
      tel: "+5491150009005",
    },
  ],
  // [n, gas, capacidad, estado, cliente, días desde, ph]
  tubos: [
    [1, GAS.oxigeno, "6 m³", "galpon_lleno", null, 5, "al-dia"],
    [2, GAS.oxigeno, "6 m³", "galpon_lleno", null, 5, "al-dia"],
    [3, GAS.argon, "10 m³", "galpon_lleno", null, 5, "al-dia"],
    [4, GAS.co2, "25 kg", "galpon_lleno", null, 5, "al-dia"],
    [5, GAS.mix20, "10 m³", "galpon_lleno", null, 5, "al-dia"],
    [6, GAS.nitrogeno, "6 m³", "galpon_lleno", null, 5, "al-dia"],
    [7, GAS.oxigeno, "6 m³", "galpon_lleno", null, 9, "por-vencer"],
    [8, GAS.nitrogeno, "6 m³", "galpon_lleno", null, 9, "vencida"],
    [9, GAS.acetileno, "8 kg", "galpon_vacio", null, 3, "al-dia"],
    [10, GAS.co2, "25 kg", "galpon_vacio", null, 3, "al-dia"],
    [11, GAS.argon, "10 m³", "cliente", 1, 70, "al-dia"],
    [12, GAS.oxigeno, "6 m³", "cliente", 1, 10, "al-dia"],
    [13, GAS.mix20, "10 m³", "cliente", 1, 25, "al-dia"],
    [14, GAS.oxigeno, "6 m³", "cliente", 2, 40, "al-dia"],
    [15, GAS.co2, "25 kg", "cliente", 2, 75, "al-dia"],
    [16, GAS.argon, "10 m³", "cliente", 5, 95, "al-dia"],
    [17, GAS.oxigeno, "6 m³", "galpon_vacio", null, 2, "al-dia"],
    [18, GAS.oxigeno, "6 m³", "galpon_lleno", null, 2, "al-dia"],
    [19, GAS.argon, "10 m³", "galpon_lleno", null, 2, "al-dia"],
    [20, GAS.co2, "25 kg", "galpon_lleno", null, 2, "al-dia"],
  ] as const,
};

type Ids = { clientes: Record<number, string>; tubos: Record<number, string> };

/** Ids de los QA-TEST que hay en la base (por nombre y número grabado). */
export async function idsQaTest(db: Db = admin()): Promise<{ clientes: string[]; tubos: string[]; porNumero: Ids }> {
  const { data: cl, error: e1 } = await db.from("clientes").select("id, nombre").ilike("nombre", `${PREFIJO}%`);
  revisar("leer clientes", e1);
  const { data: tb, error: e2 } = await db.from("tubos").select("id, numero_grabado").gte("numero_grabado", String(NUMERO_MIN)).lte("numero_grabado", String(NUMERO_MAX));
  revisar("leer tubos", e2);
  const porNumero: Ids = { clientes: {}, tubos: {} };
  for (const c of cl ?? []) {
    const m = /Cliente (\d+)/.exec(c.nombre);
    if (m) porNumero.clientes[Number(m[1])] = c.id;
  }
  // numero_grabado es texto: el filtro por rango de texto alcanza porque todos tienen 7 dígitos; igual se revisa.
  const tubosQa = (tb ?? []).filter((t) => /^999\d{4}$/.test(t.numero_grabado ?? "") && Number(t.numero_grabado) >= NUMERO_MIN && Number(t.numero_grabado) <= NUMERO_MAX);
  for (const t of tubosQa) porNumero.tubos[Number(t.numero_grabado) - NUMERO_MIN + 1] = t.id;
  // Tubos de clientes QA-TEST (23/12): pueden no tener número, se reconocen por su dueño.
  const { data: ajenos, error: e3 } = await db.from("tubos_de_clientes").select("tubo_id").in("cliente_id", (cl ?? []).map((c) => c.id));
  revisar("leer tubos de clientes", e3);
  const tubos = [...new Set([...tubosQa.map((t) => t.id), ...(ajenos ?? []).map((t) => t.tubo_id)])];
  return { clientes: (cl ?? []).map((c) => c.id), tubos, porNumero };
}

export async function cargarQaTest(): Promise<Ids> {
  const db = admin();
  const antes = await idsQaTest(db);
  if (antes.clientes.length || antes.tubos.length) await borrarQaTest("sobras de una corrida anterior");
  const ahora = Date.now();
  const hace = (dias: number) => new Date(ahora - dias * DIA).toISOString();

  const { data: cl, error: e1 } = await db
    .from("clientes")
    .insert(
      ESCENARIO.clientes.map((c) => ({
        nombre: c.nombre,
        razon_social: c.nombre,
        direccion: c.direccion,
        telefono_e164: c.tel,
        lat: c.lat,
        lng: c.lng,
        paga_alquiler: c.paga,
        notas: NOTA,
      })),
    )
    .select("id, nombre");
  revisar("clientes", e1);
  const ids: Ids = { clientes: {}, tubos: {} };
  for (const c of cl ?? []) ids.clientes[Number(/Cliente (\d+)/.exec(c.nombre)![1])] = c.id;
  // El alquiler rige desde hace 4 meses (el trigger lo deja con fecha de hoy).
  revisar("alquiler", (await db.from("clientes_alquiler_hist").update({ desde: fechaAr(ahora - 120 * DIA) }).in("cliente_id", Object.values(ids.clientes))).error);
  anotar("creado", "clientes", (cl ?? []).map((c) => c.nombre));

  const ph = (tipo: string) => (tipo === "por-vencer" ? phQueVence(20) : tipo === "vencida" ? phQueVence(-15) : phQueVence(900));
  const filas = ESCENARIO.tubos.map(([n, gas, capacidad, estado, clienteN, dias, prueba]) => ({
    codigo: codigo(n),
    numero_grabado: numero(n),
    gas_id: gas,
    capacidad,
    material: "Acero",
    anio_fabricacion: 2018,
    ph_ultima: ph(prueba),
    estado,
    cliente_id: clienteN ? ids.clientes[clienteN]! : null,
    desde: hace(dias),
    created_at: hace(dias + 30),
  }));
  const { data: tb, error: e2 } = await db.from("tubos").insert(filas).select("id, numero_grabado");
  revisar("tubos", e2);
  for (const t of tb ?? []) ids.tubos[Number(t.numero_grabado) - NUMERO_MIN + 1] = t.id;
  anotar("creado", "tubos", filas.map((f) => `${f.codigo} ${f.estado}`));

  // Movimientos que explican el estado: alta y, a los que están en un cliente, la entrega con su estadía.
  // Los que están en el galpón se dieron de alta el día de su "desde"; los que están en un cliente, antes de la entrega
  // (auditoría UX 20/12: la ficha decía "Desde 14/12" y "Último movimiento 14/11").
  const altas = ESCENARIO.tubos.map(([n, , , , c, dias]) => ({ tubo_id: ids.tubos[n]!, tipo: "alta" as const, cliente_id: null, ocurrido_en: hace(c === null ? dias : dias + 30), notas: NOTA }));
  revisar("altas", (await db.from("movimientos").insert(altas)).error);
  const enCliente = ESCENARIO.tubos.filter((t) => t[4] !== null);
  const { data: ent, error: e3 } = await db
    .from("movimientos")
    .insert(enCliente.map(([n, , , , c, dias]) => ({ tubo_id: ids.tubos[n]!, tipo: "entrega" as const, cliente_id: ids.clientes[c!]!, ocurrido_en: hace(dias), notas: NOTA })))
    .select("id, tubo_id, cliente_id, ocurrido_en");
  revisar("entregas", e3);
  revisar(
    "estadías",
    (await db.from("estadias").insert((ent ?? []).map((m) => ({ tubo_id: m.tubo_id, cliente_id: m.cliente_id!, desde: fechaAr(new Date(m.ocurrido_en).getTime()), periodos_sin_cargo: 0, mov_entrega_id: m.id })))).error,
  );
  anotar("creado", "movimientos y estadías", { altas: altas.length, entregas: ent?.length });
  return ids;
}

/** Usuario QA-TEST Empleado por la API de administración (la suite automática; el testeo manual lo crea en la app). */
export async function crearEmpleadoQa(contrasena: string): Promise<string> {
  const db = admin();
  const email = `${EMPLEADO_QA.usuario}@${DOMINIO}`;
  const { data: lista } = await db.auth.admin.listUsers({ perPage: 200 });
  const ya = lista?.users.find((u) => u.email === email);
  if (ya) {
    revisar("contraseña empleado", (await db.auth.admin.updateUserById(ya.id, { password: contrasena, ban_duration: "none" })).error);
    await db.from("profiles").update({ activo: true }).eq("id", ya.id);
    return ya.id;
  }
  const { data, error } = await db.auth.admin.createUser({ email, password: contrasena, email_confirm: true, user_metadata: { nombre: EMPLEADO_QA.nombre } });
  revisar("crear empleado", error);
  const id = data.user!.id;
  revisar("perfil empleado", (await db.from("profiles").upsert({ id, nombre: EMPLEADO_QA.nombre, usuario: EMPLEADO_QA.usuario, rol: "empleado", activo: true })).error);
  anotar("creado", "usuario", EMPLEADO_QA);
  return id;
}

async function idEmpleadoQa(db: Db): Promise<string | null> {
  const { data } = await db.from("profiles").select("id").eq("usuario", EMPLEADO_QA.usuario).maybeSingle();
  return data?.id ?? null;
}

/**
 * Borra todo lo QA-TEST. Nunca toca algo que no cuelgue de un cliente QA-TEST, un tubo 9990001–9990099,
 * el usuario QA-TEST Empleado o una fila con la nota/destino "QA-TEST".
 */
export async function borrarQaTest(motivo = "limpieza"): Promise<Record<string, number>> {
  const db = admin();
  const { clientes: C, tubos: T } = await idsQaTest(db);
  const empleado = await idEmpleadoQa(db);
  const contado: Record<string, number> = {};
  const borrar = async (que: string, consulta: PromiseLike<{ error: { message: string } | null; count: number | null }>) => {
    const { error, count } = await consulta;
    revisar(`borrar ${que}`, error);
    if (count) contado[que] = (contado[que] ?? 0) + count;
  };
  const enLista = <X,>(xs: X[]) => (xs.length ? xs : ["00000000-0000-0000-0000-000000000000" as X]);

  const visitas = ((await db.from("visitas").select("id").in("cliente_id", enLista(C))).data ?? []).map((v) => v.id);
  const remitos = ((await db.from("remitos").select("id").in("cliente_id", enLista(C))).data ?? []).map((r) => r.id);
  const pagos = ((await db.from("pagos").select("id").in("cliente_id", enLista(C))).data ?? []).map((p) => p.id);
  const facturas = ((await db.from("facturas").select("id").in("cliente_id", enLista(C))).data ?? []).map((f) => f.id);
  const tandasDeTubos = ((await db.from("tanda_items").select("tanda_id").in("tubo_id", enLista(T))).data ?? []).map((t) => t.tanda_id);
  const tandasQa = ((await db.from("tandas").select("id").ilike("destino", `${PREFIJO}%`)).data ?? []).map((t) => t.id);
  const tandas = [...new Set([...tandasDeTubos, ...tandasQa])];
  // Una tanda que además tiene tubos reales no se borra: solo se le sacan los QA-TEST.
  const conReales = new Set(((await db.from("tanda_items").select("tanda_id, tubo_id").in("tanda_id", enLista(tandas))).data ?? []).filter((x) => !T.includes(x.tubo_id)).map((x) => x.tanda_id));

  // Archivos de Storage colgados de lo QA-TEST.
  const archivos: [string, string][] = [];
  for (const f of (await db.from("facturas").select("archivo_path").in("id", enLista(facturas))).data ?? []) if (f.archivo_path) archivos.push(["facturas", f.archivo_path]);
  for (const p of (await db.from("pagos").select("comprobante_path").in("id", enLista(pagos))).data ?? []) if (p.comprobante_path) archivos.push(["comprobantes", p.comprobante_path]);
  for (const v of (await db.from("visitas").select("firma_path").in("id", enLista(visitas))).data ?? []) if (v.firma_path) archivos.push(["firmas", v.firma_path]);
  for (const r of (await db.from("remitos").select("pdf_path").in("id", enLista(remitos))).data ?? []) if (r.pdf_path) archivos.push(["remitos", r.pdf_path]);
  for (const t of (await db.from("tubos").select("certificado_path").in("id", enLista(T))).data ?? []) if (t.certificado_path) archivos.push(["certificados", t.certificado_path]);

  // Primero los archivos: si después falla un borrado en la base, no quedan PDF ni firmas sueltos.
  for (const [bucket, ruta] of archivos) {
    const { error } = await db.storage.from(bucket).remove([ruta]);
    if (!error) contado[`archivos ${bucket}`] = (contado[`archivos ${bucket}`] ?? 0) + 1;
  }
  await borrar("aplicaciones de pago", db.from("pago_aplicaciones").delete({ count: "exact" }).in("pago_id", enLista(pagos)));
  await borrar("aplicaciones de pago (factura)", db.from("pago_aplicaciones").delete({ count: "exact" }).in("factura_id", enLista(facturas)));
  await borrar("pagos", db.from("pagos").delete({ count: "exact" }).in("id", enLista(pagos)));
  await borrar("facturas", db.from("facturas").delete({ count: "exact" }).in("id", enLista(facturas)));
  await borrar("ítems de remito", db.from("remito_items").delete({ count: "exact" }).in("remito_id", enLista(remitos)));
  await borrar("ítems de remito (tubo)", db.from("remito_items").delete({ count: "exact" }).in("tubo_id", enLista(T)));
  await borrar("remitos", db.from("remitos").delete({ count: "exact" }).in("id", enLista(remitos)));
  await borrar("paradas", db.from("paradas").delete({ count: "exact" }).in("cliente_id", enLista(C)));
  await borrar("pedidos", db.from("pedidos").delete({ count: "exact" }).in("cliente_id", enLista(C)));
  await borrar("avisos pospuestos", db.from("avisos_pospuestos").delete({ count: "exact" }).in("tubo_id", enLista(T)));
  await borrar("estadías", db.from("estadias").delete({ count: "exact" }).in("tubo_id", enLista(T)));
  await borrar("estadías (cliente)", db.from("estadias").delete({ count: "exact" }).in("cliente_id", enLista(C)));
  await borrar("ítems de tanda", db.from("tanda_items").delete({ count: "exact" }).in("tubo_id", enLista(T)));
  await borrar("movimientos", db.from("movimientos").delete({ count: "exact" }).in("tubo_id", enLista(T)));
  await borrar("movimientos (cliente)", db.from("movimientos").delete({ count: "exact" }).in("cliente_id", enLista(C)));
  await borrar("movimientos (visita)", db.from("movimientos").delete({ count: "exact" }).in("visita_id", enLista(visitas)));
  // Una tanda solo se borra si quedó sin movimientos (los de los tubos QA-TEST ya se borraron).
  await borrar("tandas", db.from("tandas").delete({ count: "exact" }).in("id", enLista(tandas.filter((t) => !conReales.has(t)))));
  await borrar("visitas", db.from("visitas").delete({ count: "exact" }).in("id", enLista(visitas)));
  await borrar("tubos", db.from("tubos").delete({ count: "exact" }).in("id", enLista(T)));
  await borrar("alquiler", db.from("clientes_alquiler_hist").delete({ count: "exact" }).in("cliente_id", enLista(C)));
  await borrar("clientes", db.from("clientes").delete({ count: "exact" }).in("id", enLista(C)));

  // Avisos vistos: la clave lleva el id del tubo o del cliente.
  const ids = [...T, ...C];
  for (let i = 0; i < ids.length; i += 20) {
    const filtro = ids.slice(i, i + 20).map((id) => `aviso_clave.ilike.%${id}%`).join(",");
    await borrar("avisos vistos", db.from("avisos_vistos").delete({ count: "exact" }).or(filtro));
  }
  if (empleado) {
    await borrar("avisos vistos (empleado)", db.from("avisos_vistos").delete({ count: "exact" }).eq("usuario_id", empleado));
    // Días de camión del empleado QA-TEST (solo puede tener tubos QA-TEST: no hay otros en su camión).
    await borrar("días de camión (empleado)", db.from("jornadas_camion").delete({ count: "exact" }).eq("usuario_id", empleado));
  }
  anotar("borrado", `QA-TEST (${motivo})`, contado);
  return contado;
}

/** Desactiva y borra los usuarios QA-TEST (el de la suite y los que se crean desde Configuración). */
export async function borrarEmpleadoQa(): Promise<number> {
  const db = admin();
  const { data } = await db.from("profiles").select("id, nombre, usuario").ilike("nombre", `${PREFIJO}%`);
  for (const p of data ?? []) {
    await db.from("profiles").update({ activo: false }).eq("id", p.id);
    anotar("modificado", "usuario desactivado", p.usuario);
    await db.from("avisos_vistos").delete().eq("usuario_id", p.id);
    await db.from("jornadas_camion").delete().eq("usuario_id", p.id);
    const { error } = await db.auth.admin.deleteUser(p.id);
    revisar("borrar usuario", error);
    await db.from("profiles").delete().eq("id", p.id);
    anotar("borrado", "usuario", p.usuario);
  }
  return data?.length ?? 0;
}

/** Precio de prueba: se carga con este importe y una fecha futura, y se borra al terminar. */
export const PRECIO_QA = 11_111;
export async function borrarPreciosQa(): Promise<number> {
  const { count, error } = await admin().from("tarifas").delete({ count: "exact" }).eq("precio", PRECIO_QA).gt("vigente_desde", fechaAr(Date.now()));
  revisar("borrar precio", error);
  if (count) anotar("borrado", "precio de prueba", count);
  return count ?? 0;
}

/** Numerador de remitos antes del testeo (18/12/2026: último 112). */
export const REMITO_ANTES = Number(process.env.QA_REMITO_ANTES ?? 112);
/**
 * Vuelve el numerador a como estaba (aprobado por el dueño el 18/12), solo si después de borrar los QA-TEST
 * no queda ningún remito más alto.
 */
export async function volverNumeradorRemitos(): Promise<string> {
  const { data } = await admin().from("remitos").select("numero").order("numero", { ascending: false }).limit(1);
  const max = Number(data?.[0]?.numero ?? 0);
  if (max > REMITO_ANTES) {
    anotar("nota", "numerador de remitos NO se toca: hay un remito más alto", { max });
    return `no se tocó (hay un remito ${max})`;
  }
  try {
    // La API de administración y `supabase db query` corren sin permiso sobre el numerador: hace falta una conexión
    // directa a Postgres (script con `pg`, fuera del repo, en QA_NUMERADOR_SCRIPT).
    if (!process.env.QA_NUMERADOR_SCRIPT) throw new Error("Falta QA_NUMERADOR_SCRIPT");
    execSync(`node "${process.env.QA_NUMERADOR_SCRIPT}" "${process.cwd()}"`, { stdio: "pipe", timeout: 120_000 });
  } catch (e) {
    anotar("nota", "numerador de remitos: no se pudo volver solo, hay que hacerlo a mano", String(e).slice(0, 200));
    return "pendiente: volverlo a mano";
  }
  anotar("modificado", "numerador de remitos", { vuelve_a: REMITO_ANTES });
  return `vuelto a ${REMITO_ANTES}`;
}

/** Cuenta lo que quede con el prefijo o el rango: tiene que dar todo 0. */
export async function contarQaTest(): Promise<Record<string, number>> {
  const db = admin();
  const { clientes, tubos } = await idsQaTest(db);
  const c = async (t: "facturas" | "pagos" | "paradas" | "pedidos" | "remitos" | "visitas" | "estadias", col: string, v: string[]) =>
    v.length ? ((await db.from(t).select("id", { count: "exact", head: true }).in(col, v)).count ?? 0) : 0;
  const notas = async (t: "movimientos") => {
    const r = await db.from(t).select("id", { count: "exact", head: true }).ilike("notas", `%${PREFIJO}%`);
    revisar(`contar ${t}`, r.error);
    return r.count ?? 0;
  };
  return {
    clientes: clientes.length,
    tubos: tubos.length,
    tandas: (await db.from("tandas").select("id", { count: "exact", head: true }).ilike("destino", `${PREFIJO}%`)).count ?? 0,
    usuarios: (await db.from("profiles").select("id", { count: "exact", head: true }).ilike("nombre", `${PREFIJO}%`)).count ?? 0,
    preciosQa: (await db.from("tarifas").select("id", { count: "exact", head: true }).eq("precio", PRECIO_QA)).count ?? 0,
    movimientosConNota: await notas("movimientos"),
    facturas: await c("facturas", "cliente_id", clientes),
    pagos: await c("pagos", "cliente_id", clientes),
    paradas: await c("paradas", "cliente_id", clientes),
  };
}
