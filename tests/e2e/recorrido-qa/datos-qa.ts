import { borrarTandasDelTest } from "../../limpieza";
import { clienteAdmin, clienteComo, type Cliente } from "../../rls/ayuda";

/**
 * Datos de la revisión de entrega (docs/QA-ENTREGA.md). Se suman a los del seed y se borran al terminar,
 * solo lo que se creó acá. Todo lleva la marca «QA» en el código o el número para reconocerlo.
 * Casos de borde de docs/prompt-qa-entrega.md §3.4: nombre largo, montos grandes y 60 tubos.
 */

export const NOMBRE_LARGO = "Metalúrgica y Tornería Hermanos Fernández S.R.L.";
const GASES: readonly [string, ...string[]] = [
  "00000000-0000-4000-a000-000000000001",
  "00000000-0000-4000-a000-000000000002",
  "00000000-0000-4000-a000-000000000003",
  "00000000-0000-4000-a000-000000000004",
  "00000000-0000-4000-a000-000000000005",
];

export type DatosQA = {
  largo: string;
  vacio: string;
  tuboLargo: string;
  tuboGalpon: string;
  remito: string;
  token: string;
  visita: string;
  tanda: string;
  pagoAConfirmar: string;
  creado: Creado;
};

type Creado = { clientes: string[]; tubos: string[]; visitas: string[]; tandas: string[]; pedidos: string[] };

const hace = (dias: number) => new Date(Date.now() - dias * 86_400_000);
const fecha = (d: Date) => d.toISOString().slice(0, 10);

function ok<R extends { data: unknown; error: { message: string } | null }>(r: R, que: string): NonNullable<R["data"]> {
  if (r.error || r.data === null || r.data === undefined) throw new Error(`${que}: ${r.error?.message ?? "sin datos"}`);
  return r.data as NonNullable<R["data"]>;
}

function sinError(r: { error: { message: string } | null }, que: string) {
  if (r.error) throw new Error(`${que}: ${r.error.message}`);
}

const gas = (i: number): string => GASES[i % GASES.length] ?? GASES[0];

export async function crearDatosQA(): Promise<DatosQA> {
  try {
    return await crear();
  } catch (e) {
    await borrarDatosQA();
    throw e;
  }
}

async function crear(): Promise<DatosQA> {
  const admin = clienteAdmin();
  const duenio: Cliente = await clienteComo("duenio");
  const empleado: Cliente = await clienteComo("empleado");
  const marca = `QA${Date.now().toString(36).toUpperCase()}`;
  const creado: Creado = { clientes: [], tubos: [], visitas: [], tandas: [], pedidos: [] };

  // Cliente con nombre largo, paga alquiler, con teléfono y ubicación.
  const largo = ok(
    await admin
      .from("clientes")
      .insert({
        nombre: NOMBRE_LARGO,
        razon_social: `${NOMBRE_LARGO} (${marca})`,
        cuit: "30-71555666-9",
        direccion: "Av. Presidente Perón 12345, Parque Industrial Pilar, Buenos Aires",
        telefono_e164: "+5491153038409",
        contacto: "Ernesto Fernández",
        lat: -34.4381,
        lng: -58.8662,
        paga_alquiler: true,
        notas: marca,
      })
      .select("id")
      .single(),
    "cliente largo",
  ).id;
  creado.clientes.push(largo);
  await admin.from("clientes_alquiler_hist").update({ desde: "2026-01-01" }).eq("cliente_id", largo);

  // Cliente recién creado: sin teléfono, sin ubicación, sin tubos ni cuenta (estados vacíos).
  const vacio = ok(
    await admin.from("clientes").insert({ nombre: `Cliente nuevo ${marca}`, paga_alquiler: false, notas: marca }).select("id").single(),
    "cliente vacío",
  ).id;
  creado.clientes.push(vacio);

  // 60 tubos en el cliente largo, con estadías de 5 a 95 días.
  const filas = Array.from({ length: 60 }, (_, i) => ({
    codigo: `P${9000000 + i}${marca}`,
    numero_grabado: String(9000000 + i),
    gas_id: gas(i),
    capacidad: i % 3 === 0 ? "10 m³" : "6 m³",
    material: "Acero",
    anio_fabricacion: 2015 + (i % 8),
    ph_ultima: fecha(hace(365 * 2 + i * 7)),
    estado: "cliente" as const,
    cliente_id: largo,
    desde: hace(5 + ((i * 3) % 91)).toISOString(),
  }));
  const tubos = ok(await admin.from("tubos").insert(filas).select("id,desde"), "tubos");
  creado.tubos.push(...tubos.map((t) => t.id));
  const movs = ok(
    await admin
      .from("movimientos")
      .insert(tubos.map((t) => ({ tubo_id: t.id, tipo: "entrega" as const, cliente_id: largo, ocurrido_en: t.desde })))
      .select("id,tubo_id,ocurrido_en"),
    "entregas",
  );
  sinError(
    await admin.from("estadias").insert(
      movs.map((m) => ({ tubo_id: m.tubo_id, cliente_id: largo, desde: fecha(new Date(m.ocurrido_en)), mov_entrega_id: m.id })),
    ),
    "estadías",
  );

  // Dos tubos en el galpón para el remito y la tanda, y uno más vacío.
  const extra = ok(
    await admin
      .from("tubos")
      .insert([
        { codigo: `P8000001${marca}`, numero_grabado: "8000001", gas_id: gas(4), capacidad: "6 m³", ph_ultima: "2024-05-01", estado: "galpon_lleno" as const },
        { codigo: `P8000002${marca}`, numero_grabado: "8000002", gas_id: gas(0), capacidad: "6 m³", ph_ultima: "2024-05-01", estado: "galpon_vacio" as const },
      ])
      .select("id"),
    "tubos extra",
  );
  creado.tubos.push(...extra.map((t) => t.id));
  const [tuboGalpon, tuboVacio] = extra.map((t) => t.id) as [string, string];

  // Visita con remito al cliente largo (entrega de un tubo).
  const visita = ok(await duenio.rpc("abrir_visita", { p_cliente: largo, p_lat: -34.4381, p_lng: -58.8662, p_precision: 12 }), "visita");
  creado.visitas.push(visita);
  ok(await duenio.rpc("registrar_movimiento", { p_tubo: tuboGalpon, p_tipo: "entrega", p_cliente: largo, p_visita: visita }), "entrega");
  const remito = ok(await duenio.rpc("cerrar_visita", { p_visita: visita, p_firmante: "Ernesto Fernández" }), "remito");
  const token = ok(await admin.from("remitos").select("token").eq("id", remito).single(), "token").token;

  // Facturas: una grande y vencida, una chica al día.
  ok(
    await admin
      .from("facturas")
      .insert([
        { cliente_id: largo, numero: `A-0001-${marca}`, fecha: fecha(hace(45)), vencimiento: fecha(hace(35)), importe: 1234567, periodo: "Octubre" },
        { cliente_id: largo, numero: `A-0002-${marca}`, fecha: fecha(hace(5)), vencimiento: fecha(hace(-10)), importe: 30000, periodo: "Noviembre" },
      ])
      .select("id"),
    "facturas",
  );
  ok(await duenio.rpc("registrar_pago", { p_cliente: largo, p_importe: 500000, p_medio: "transferencia", p_fecha: fecha(hace(20)) }), "pago dueño");
  const pagoAConfirmar = ok(
    await empleado.rpc("registrar_pago", { p_cliente: largo, p_importe: 15000, p_medio: "efectivo" }),
    "pago empleado",
  );

  // Tanda a recarga abierta con un tubo vacío.
  const tanda = ok(await duenio.rpc("armar_tanda", { p_tipo: "recarga", p_destino: "Planta de recarga" }), "tanda");
  creado.tandas.push(tanda);
  ok(await duenio.rpc("registrar_movimiento", { p_tubo: tuboVacio, p_tipo: "envio_recarga", p_tanda: tanda }), "envío a recarga");

  // Pedido de retiro por teléfono y parada en el recorrido de hoy.
  const pedido = ok(
    await admin.from("pedidos").insert({ cliente_id: largo, tipo: "retiro", cantidad: 3, nota: `Llamó Ernesto ${marca}` }).select("id").single(),
    "pedido",
  ).id;
  creado.pedidos.push(pedido);
  ok(await duenio.rpc("sumar_parada", { p_cliente: largo, p_pedido: pedido }), "parada");

  return { largo, vacio, tuboLargo: tubos[0]?.id ?? "", tuboGalpon, remito, token, visita, tanda, pagoAConfirmar, creado };
}

/**
 * Borra solo lo creado por crearDatosQA (nunca el seed ni otros datos): se reconoce por la marca «QA…»
 * en las notas del cliente y en el código del tubo. Sirve también si la preparación quedó a medias.
 */
export async function borrarDatosQA(): Promise<void> {
  const admin = clienteAdmin();
  const clientes = ((await admin.from("clientes").select("id").like("notas", "QA%")).data ?? []).map((c) => c.id);
  const tubos = ((await admin.from("tubos").select("id").like("codigo", "P_______QA%")).data ?? []).map((t) => t.id);
  const visitas = clientes.length ? ((await admin.from("visitas").select("id").in("cliente_id", clientes)).data ?? []).map((v) => v.id) : [];
  const tandas = tubos.length ? ((await admin.from("tanda_items").select("tanda_id").in("tubo_id", tubos)).data ?? []).map((t) => t.tanda_id) : [];
  if (clientes.length) {
    await admin.from("paradas").delete().in("cliente_id", clientes);
    await admin.from("pedidos").delete().in("cliente_id", clientes);
    await admin.from("pagos").delete().in("cliente_id", clientes);
    await admin.from("facturas").delete().in("cliente_id", clientes);
  }
  if (visitas.length) await admin.from("remitos").delete().in("visita_id", visitas);
  if (tubos.length) {
    // Subir un tubo de la revisión al camión abre el día del usuario de prueba: si queda abierto,
    // los retiros de los tests van al camión en vez de al galpón.
    const cargas = (await admin.from("movimientos").select("usuario_id").in("tubo_id", tubos).eq("tipo", "carga_camion")).data ?? [];
    const usuarios = [...new Set(cargas.map((m) => m.usuario_id).filter((u): u is string => u !== null))];
    if (usuarios.length) await admin.from("jornadas_camion").delete().in("usuario_id", usuarios).eq("cerrada", false);
    await admin.from("estadias").delete().in("tubo_id", tubos);
    await admin.from("tanda_items").delete().in("tubo_id", tubos);
    await admin.from("movimientos").delete().in("tubo_id", tubos);
  }
  // Solo las que quedaron vacías: una tanda real con otros tubos no se toca.
  await borrarTandasDelTest(admin, [...new Set(tandas)], new Set());
  if (visitas.length) await admin.from("visitas").delete().in("id", visitas);
  if (tubos.length) await admin.from("tubos").delete().in("id", tubos);
  if (clientes.length) {
    await admin.from("clientes_alquiler_hist").delete().in("cliente_id", clientes);
    await admin.from("clientes").delete().in("id", clientes);
  }
}
