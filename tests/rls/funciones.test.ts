import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import type { Database } from "@/lib/supabase/tipos";
import { borrarTandasDelTest, idsDeTandas } from "../limpieza";

let tandasPrevias = new Set<string>();
import { IDS, clienteAdmin, clienteAnonimo, clienteComo, type Cliente } from "./ayuda";

type TipoMovimiento = Database["public"]["Enums"]["tipo_movimiento"];

/**
 * Funciones base de la base de datos: transiciones (§8.1), idempotencia (§11),
 * visita → remito (§8.7) y FIFO de pagos (§8.3, casos F1/F2).
 */

let duenio: Cliente;
let empleado: Cliente;
const admin = clienteAdmin();
const marca = `FN ${Date.now()}`;
const clientes: string[] = [];
const tubos: string[] = [];
const facturas: string[] = [];
const tandas: string[] = [];
const jornadas: string[] = [];

async function crearCliente(nombre: string): Promise<string> {
  const { data, error } = await admin.from("clientes").insert({ nombre: `${marca} ${nombre}` }).select("id").single();
  if (error) throw error;
  clientes.push(data.id);
  return data.id;
}

async function crearTubo(sufijo: string, estado: "galpon_lleno" | "galpon_vacio" = "galpon_lleno"): Promise<string> {
  const { data, error } = await admin
    .from("tubos")
    .insert({ codigo: `T${Date.now()}${sufijo}`, gas_id: IDS.gasOxigeno, estado, ph_ultima: "2024-01-01" })
    .select("id")
    .single();
  if (error) throw error;
  tubos.push(data.id);
  return data.id;
}

beforeAll(async () => {
  tandasPrevias = await idsDeTandas(admin);
  [duenio, empleado] = await Promise.all([clienteComo("duenio"), clienteComo("empleado")]);
});

afterAll(async () => {
  const { data: rem } = await admin.from("remitos").select("id, visita_id").in("cliente_id", clientes);
  const remitos = (rem ?? []).map((r) => r.id);
  if (remitos.length) {
    await admin.from("remito_items").delete().in("remito_id", remitos);
    await admin.from("remitos").delete().in("id", remitos);
  }
  if (jornadas.length) await admin.from("jornadas_camion").delete().in("id", jornadas);
  if (tubos.length) {
    await admin.from("estadias").delete().in("tubo_id", tubos);
    await admin.from("tanda_items").delete().in("tubo_id", tubos);
    await admin.from("movimientos").delete().in("tubo_id", tubos);
    await admin.from("tubos").delete().in("id", tubos);
  }
  await borrarTandasDelTest(admin, tandas, tandasPrevias);
  if (clientes.length) {
    await admin.from("visitas").delete().in("cliente_id", clientes);
    await admin.from("pagos").delete().in("cliente_id", clientes);
    await admin.from("facturas").delete().in("cliente_id", clientes);
    await admin.from("clientes_alquiler_hist").delete().in("cliente_id", clientes);
    await admin.from("clientes").delete().in("id", clientes);
  }
});

describe("registrar_movimiento", () => {
  it("entrega y retiro: estado, estadía e idempotencia (2.11, 2.12, 2.16)", async () => {
    const cliente = await crearCliente("Entrega");
    const tubo = await crearTubo("a");
    const clave = randomUUID();
    const args = { p_tubo: tubo, p_tipo: "entrega" as const, p_cliente: cliente, p_idempotency: clave, p_lat: -34.45, p_lng: -58.9, p_precision: 12 };

    // Doble toque: dos llamadas con la misma clave → un solo movimiento.
    const [a, b] = await Promise.all([empleado.rpc("registrar_movimiento", args), empleado.rpc("registrar_movimiento", args)]);
    expect(a.error).toBeNull();
    expect(b.error).toBeNull();
    const { count } = await admin.from("movimientos").select("id", { count: "exact", head: true }).eq("tubo_id", tubo).eq("tipo", "entrega");
    expect(count).toBe(1);

    const { data: t } = await admin.from("tubos").select("estado, cliente_id").eq("id", tubo).single();
    expect(t).toEqual({ estado: "cliente", cliente_id: cliente });
    const { data: est } = await admin.from("estadias").select("hasta").eq("tubo_id", tubo);
    expect(est).toEqual([{ hasta: null }]);
    // Primera entrega: el cliente sin ubicación toma la de la entrega.
    const { data: c } = await admin.from("clientes").select("lat, lng").eq("id", cliente).single();
    expect(c).toEqual({ lat: -34.45, lng: -58.9 });

    const ret = await empleado.rpc("registrar_movimiento", { p_tubo: tubo, p_tipo: "retiro", p_idempotency: randomUUID() });
    expect(ret.error).toBeNull();
    const { data: t2 } = await admin.from("tubos").select("estado, cliente_id").eq("id", tubo).single();
    expect(t2).toEqual({ estado: "galpon_vacio", cliente_id: null });
    const { data: est2 } = await admin.from("estadias").select("hasta").eq("tubo_id", tubo);
    expect(est2?.[0]?.hasta).not.toBeNull();
  });

  it("pide confirmación si figura en otro cliente o vacío (2.13, 2.14)", async () => {
    const [c1, c2] = await Promise.all([crearCliente("Uno"), crearCliente("Dos")]);
    const tubo = await crearTubo("b");
    await duenio.rpc("registrar_movimiento", { p_tubo: tubo, p_tipo: "entrega", p_cliente: c1 });

    const sinConfirmar = await duenio.rpc("registrar_movimiento", { p_tubo: tubo, p_tipo: "entrega", p_cliente: c2 });
    expect(sinConfirmar.error?.message).toBe("requiere_confirmacion");
    expect(sinConfirmar.error?.details).toContain("Uno");

    const confirmado = await duenio.rpc("registrar_movimiento", { p_tubo: tubo, p_tipo: "entrega", p_cliente: c2, p_confirmado: true });
    expect(confirmado.error).toBeNull();
    const { data: est } = await admin.from("estadias").select("cliente_id, hasta").eq("tubo_id", tubo).order("created_at");
    expect(est?.map((e) => [e.cliente_id, e.hasta === null])).toEqual([[c1, false], [c2, true]]);

    const vacio = await crearTubo("c", "galpon_vacio");
    const v = await empleado.rpc("registrar_movimiento", { p_tubo: vacio, p_tipo: "entrega", p_cliente: c1 });
    expect(v.error?.message).toBe("requiere_confirmacion");
    expect(v.error?.details).toBe("Figura vacío, ¿lo entregás igual?");
  });

  it("baja: solo dueño y con motivo", async () => {
    const tubo = await crearTubo("d");
    const sinMotivo = await duenio.rpc("registrar_movimiento", { p_tubo: tubo, p_tipo: "baja" });
    expect(sinMotivo.error?.message).toBe("falta_motivo");
    const ok = await duenio.rpc("registrar_movimiento", { p_tubo: tubo, p_tipo: "baja", p_notas: "Pinchado" });
    expect(ok.error).toBeNull();
    const { data } = await admin.from("tubos").select("estado, motivo_baja").eq("id", tubo).single();
    expect(data).toEqual({ estado: "baja", motivo_baja: "Pinchado" });
  });
});

describe("visita y remito", () => {
  it("abre, registra dos tubos y al cerrar crea el remito con número y token", async () => {
    const cliente = await crearCliente("Visita");
    const [t1, t2] = await Promise.all([crearTubo("e"), crearTubo("f")]);
    const { data: visita, error } = await empleado.rpc("abrir_visita", { p_cliente: cliente });
    expect(error).toBeNull();
    const vacia = await empleado.rpc("cerrar_visita", { p_visita: String(visita) });
    expect(vacia.error?.message).toBe("visita_vacia");

    for (const t of [t1, t2]) {
      const r = await empleado.rpc("registrar_movimiento", { p_tubo: t, p_tipo: "entrega", p_visita: String(visita) });
      expect(r.error).toBeNull();
    }
    const { data: remitoId, error: e2 } = await empleado.rpc("cerrar_visita", {
      p_visita: String(visita),
      p_firmante: "Marcela",
    });
    expect(e2).toBeNull();
    // Repetir devuelve el mismo remito.
    const otra = await empleado.rpc("cerrar_visita", { p_visita: String(visita) });
    expect(otra.data).toBe(remitoId);

    const { data: remito } = await empleado.from("remitos").select("numero, token").eq("id", String(remitoId)).single();
    expect(Number(remito?.numero)).toBeGreaterThan(0);
    expect(remito?.token).toMatch(/^[A-Za-z0-9_-]{32}$/);
    const { data: items } = await empleado.from("remito_items").select("accion").eq("remito_id", String(remitoId));
    expect(items).toHaveLength(2);
  });
});

describe("cuenta corriente: FIFO (§8.3)", () => {
  it("F1 $50.000 y F2 $30.000; pago $60.000 → F1 pagada, F2 debe $20.000; pago $20.000 → todo pagado", async () => {
    const cliente = await crearCliente("FIFO");
    const { data: fs, error } = await duenio
      .from("facturas")
      .insert([
        { cliente_id: cliente, numero: "F1", fecha: "2026-11-01", vencimiento: "2026-11-10", importe: 50000 },
        { cliente_id: cliente, numero: "F2", fecha: "2026-12-01", vencimiento: "2026-12-10", importe: 30000 },
      ])
      .select("id, numero");
    expect(error).toBeNull();
    facturas.push(...(fs ?? []).map((f) => f.id));

    const p1 = await duenio.rpc("registrar_pago", { p_cliente: cliente, p_importe: 60000, p_medio: "transferencia" });
    expect(p1.error).toBeNull();
    const estados = async () =>
      (await duenio.from("v_factura_estado").select("numero, estado, saldo").eq("cliente_id", cliente).order("numero")).data;
    expect(await estados()).toEqual([
      { numero: "F1", estado: "pagada", saldo: 0 },
      { numero: "F2", estado: "parcial", saldo: 20000 },
    ]);

    const p2 = await duenio.rpc("registrar_pago", { p_cliente: cliente, p_importe: 20000, p_medio: "efectivo" });
    expect(p2.error).toBeNull();
    expect((await estados())?.map((f) => f.estado)).toEqual(["pagada", "pagada"]);

    // Anular el primero (6.10): las facturas vuelven a deber y el segundo pago se reaplica a F1.
    const anul = await duenio.rpc("anular_pago", { p_pago: String(p1.data), p_motivo: "Transferencia rebotada" });
    expect(anul.error).toBeNull();
    expect(await estados()).toEqual([
      { numero: "F1", estado: "parcial", saldo: 30000 },
      { numero: "F2", estado: "impaga", saldo: 30000 },
    ]);
    const { data: aud } = await duenio.from("auditoria").select("motivo").eq("registro_id", String(p1.data)).eq("accion", "update");
    expect(aud?.some((a) => a.motivo === "Transferencia rebotada")).toBe(true);
  });

  it("6.7 · un pago con factura elegida va a esa factura, no a la más vieja", async () => {
    const cliente = await crearCliente("Elegida");
    const { data: fs } = await duenio
      .from("facturas")
      .insert([
        { cliente_id: cliente, numero: "V1", fecha: "2026-10-01", importe: 40000 },
        { cliente_id: cliente, numero: "F3", fecha: "2026-12-05", importe: 25000 },
      ])
      .select("id, numero");
    const f3 = fs?.find((f) => f.numero === "F3")?.id;
    const r = await duenio.rpc("registrar_pago", { p_cliente: cliente, p_importe: 10000, p_medio: "efectivo", p_factura_elegida: f3 });
    expect(r.error).toBeNull();
    const { data } = await duenio.from("v_factura_estado").select("numero, estado, saldo").eq("cliente_id", cliente).order("numero");
    expect(data).toEqual([
      { numero: "F3", estado: "parcial", saldo: 15000 },
      { numero: "V1", estado: "impaga", saldo: 40000 },
    ]);
  });

  it("6.8 · un pago mayor a la deuda queda como saldo a favor", async () => {
    const cliente = await crearCliente("A favor");
    await duenio.from("facturas").insert({ cliente_id: cliente, numero: "S1", fecha: "2026-12-01", importe: 10000 });
    await duenio.rpc("registrar_pago", { p_cliente: cliente, p_importe: 15000, p_medio: "efectivo" });
    const { data } = await duenio.from("v_cliente_saldo").select("saldo, saldo_a_favor").eq("cliente_id", cliente).single();
    expect(data).toEqual({ saldo: -5000, saldo_a_favor: 5000 });
  });

  it("borrar una factura mal cargada: solo el dueño, con motivo, y el pago pasa a la otra factura", async () => {
    const cliente = await crearCliente("Borrar factura");
    const { data: fs } = await duenio
      .from("facturas")
      .insert([
        { cliente_id: cliente, numero: "MAL", fecha: "2026-10-01", importe: 40000 },
        { cliente_id: cliente, numero: "BIEN", fecha: "2026-11-01", importe: 25000 },
      ])
      .select("id, numero");
    const mal = String(fs?.find((f) => f.numero === "MAL")?.id);
    // El pago eligió justo la factura mal cargada.
    const pago = await duenio.rpc("registrar_pago", { p_cliente: cliente, p_importe: 10000, p_medio: "efectivo", p_factura_elegida: mal });
    expect(pago.error).toBeNull();

    expect((await empleado.rpc("borrar_factura", { p_factura: mal, p_motivo: "x" })).error?.message).toMatch(/sin_permiso/);
    expect((await duenio.rpc("borrar_factura", { p_factura: mal, p_motivo: "  " })).error?.message).toMatch(/falta_motivo/);
    expect((await duenio.rpc("borrar_factura", { p_factura: mal, p_motivo: "Número equivocado" })).error).toBeNull();
    expect((await duenio.rpc("borrar_factura", { p_factura: mal, p_motivo: "otra vez" })).error?.message).toMatch(/factura_no_existe/);

    const { data } = await duenio.from("v_factura_estado").select("numero, estado, saldo").eq("cliente_id", cliente);
    expect(data).toEqual([{ numero: "BIEN", estado: "parcial", saldo: 15000 }]);
    const { data: p } = await duenio.from("pagos").select("factura_elegida_id").eq("id", String(pago.data)).single();
    expect(p?.factura_elegida_id).toBeNull();
    const { data: aud } = await duenio.from("auditoria").select("motivo").eq("registro_id", mal).eq("accion", "delete");
    expect(aud?.[0]?.motivo).toBe("Número equivocado");
  });

  it("la ubicación de un cliente fuera de Argentina no se guarda (quedó una en Brasil, 18/12)", async () => {
    const cliente = await crearCliente("Ubicación");
    await duenio.from("clientes").update({ lat: -34.46, lng: -58.91 }).eq("id", cliente);
    await duenio.from("clientes").update({ lat: -27.74, lng: -48.51 }).eq("id", cliente);
    const { data } = await duenio.from("clientes").select("lat, lng").eq("id", cliente).single();
    expect(data).toEqual({ lat: -34.46, lng: -58.91 });
  });

  it("F-09 · el pago y la factura guardan una nota de hasta 300 letras", async () => {
    const cliente = await crearCliente("Con nota");
    const f = await duenio.from("facturas").insert({ cliente_id: cliente, numero: "N1", fecha: "2026-12-01", importe: 1000, notas: "Incluye acarreo" }).select("notas").single();
    expect(f.data?.notas).toBe("Incluye acarreo");
    const larga = await duenio.from("facturas").insert({ cliente_id: cliente, numero: "N2", fecha: "2026-12-01", importe: 1000, notas: "x".repeat(301) });
    expect(larga.error).not.toBeNull();
    const { data: id } = await duenio.rpc("registrar_pago", { p_cliente: cliente, p_importe: 500, p_medio: "efectivo", p_notas: "  Pagó el hijo  " });
    const { data } = await duenio.from("pagos").select("notas").eq("id", id!).single();
    expect(data?.notas).toBe("Pagó el hijo");
    const r = await duenio.rpc("registrar_pago", { p_cliente: cliente, p_importe: 500, p_medio: "efectivo", p_notas: "x".repeat(301) });
    expect(r.error?.message).toContain("nota_larga");
  });

  it("el pago del empleado queda a confirmar y no cambia el saldo hasta que el dueño lo confirma", async () => {
    const cliente = await crearCliente("A confirmar");
    await duenio.from("facturas").insert({ cliente_id: cliente, numero: "E1", fecha: "2026-12-01", importe: 30000 });
    const saldo = async () => (await duenio.from("v_cliente_saldo").select("saldo").eq("cliente_id", cliente).single()).data?.saldo;

    const r = await empleado.rpc("registrar_pago", { p_cliente: cliente, p_importe: 30000, p_medio: "cheque", p_cheque_fecha_cobro: "2027-01-15" });
    expect(r.error).toBeNull();
    expect(await saldo()).toBe(30000);
    // El empleado no ve pagos ni facturas.
    expect((await empleado.from("pagos").select("id").eq("cliente_id", cliente)).data).toEqual([]);
    expect((await empleado.from("v_cliente_saldo").select("saldo").eq("cliente_id", cliente)).data).toEqual([]);
    // Ni puede confirmarlo él mismo.
    expect((await empleado.rpc("confirmar_pago", { p_pago: String(r.data) })).error).not.toBeNull();

    const { data: p } = await duenio.from("pagos").select("estado, cheque_fecha_cobro").eq("id", String(r.data)).single();
    expect(p).toEqual({ estado: "a_confirmar", cheque_fecha_cobro: "2027-01-15" });
    expect((await duenio.rpc("confirmar_pago", { p_pago: String(r.data) })).error).toBeNull();
    expect(await saldo()).toBe(0);

    const r2 = await empleado.rpc("registrar_pago", { p_cliente: cliente, p_importe: 5000, p_medio: "efectivo" });
    expect((await duenio.rpc("rechazar_pago", { p_pago: String(r2.data), p_motivo: "" })).error).not.toBeNull();
    expect((await duenio.rpc("rechazar_pago", { p_pago: String(r2.data), p_motivo: "No lo recibí" })).error).toBeNull();
    expect(await saldo()).toBe(0);
  });

  it("6.4 · no deja repetir el número de factura del mismo cliente", async () => {
    const cliente = await crearCliente("Duplicada");
    await duenio.from("facturas").insert({ cliente_id: cliente, numero: "D1", fecha: "2026-12-01", importe: 1000 });
    const { error } = await duenio.from("facturas").insert({ cliente_id: cliente, numero: "D1", fecha: "2026-12-02", importe: 2000 });
    expect(error?.code).toBe("23505");
  });

  it("el empleado ve el nombre del dueño para el aviso de pago", async () => {
    const { data, error } = await empleado.rpc("nombre_duenio");
    expect(error).toBeNull();
    expect(typeof data).toBe("string");
    expect((await clienteAnonimo().rpc("nombre_duenio")).error).not.toBeNull();
  });
});

describe("escaneo, alta y concurrencia (fase 2)", () => {
  it("buscar_tubo encuentra por número grabado y por código (2.5)", async () => {
    const id = await crearTubo("B");
    const { data: t } = await admin.from("tubos").select("codigo").eq("id", id).single();
    const numero = `9${Date.now()}`.slice(0, 10);
    await admin.from("tubos").update({ numero_grabado: numero }).eq("id", id);
    const porNumero = await empleado.rpc("buscar_tubo", { p_texto: numero });
    expect(porNumero.data?.map((x) => x.id)).toEqual([id]);
    const porCodigo = await empleado.rpc("buscar_tubo", { p_texto: ` ${t!.codigo.toLowerCase()} ` });
    expect(porCodigo.data?.[0]?.id).toBe(id);
    const nada = await empleado.rpc("buscar_tubo", { p_texto: "NOEXISTE123" });
    expect(nada.data).toEqual([]);
  });

  it("alta_tubo: solo el dueño, sin duplicar y con clave de idempotencia (2.8, 2.10)", async () => {
    const codigo = `ALTA${Date.now()}`;
    const negado = await empleado.rpc("alta_tubo", { p_codigo: codigo, p_gas: IDS.gasOxigeno });
    expect(negado.error?.message).toBe("sin_permiso");
    const clave = randomUUID();
    const a = await duenio.rpc("alta_tubo", { p_codigo: codigo, p_gas: IDS.gasOxigeno, p_ph_ultima: "2023-05-10", p_idempotency: clave });
    expect(a.error).toBeNull();
    tubos.push(String(a.data));
    const repetido = await duenio.rpc("alta_tubo", { p_codigo: codigo, p_gas: IDS.gasOxigeno, p_idempotency: clave });
    expect(repetido.data).toBe(a.data);
    const dup = await duenio.rpc("alta_tubo", { p_codigo: codigo.toLowerCase(), p_gas: IDS.gasOxigeno });
    expect(dup.error?.message).toBe("duplicado");
    const { data: t } = await admin.from("tubos").select("ph_vence, estado").eq("id", String(a.data)).single();
    expect(t).toEqual({ ph_vence: "2028-05-10", estado: "galpon_lleno" });
  });

  it("dos celulares entregan el mismo tubo a la vez: queda en un solo lugar (2.17)", async () => {
    const [c1, c2] = await Promise.all([crearCliente("Conc A"), crearCliente("Conc B")]);
    const tubo = await crearTubo("C");
    const [r1, r2] = await Promise.all([
      empleado.rpc("registrar_movimiento", { p_tubo: tubo, p_tipo: "entrega", p_cliente: c1, p_idempotency: randomUUID() }),
      duenio.rpc("registrar_movimiento", { p_tubo: tubo, p_tipo: "entrega", p_cliente: c2, p_idempotency: randomUUID() }),
    ]);
    const ok = [r1, r2].filter((r) => !r.error);
    expect(ok).toHaveLength(1);
    expect([r1, r2].find((r) => r.error)?.error?.message).toBe("requiere_confirmacion");
    const { data: abiertas } = await admin.from("estadias").select("cliente_id").eq("tubo_id", tubo).is("hasta", null);
    expect(abiertas).toHaveLength(1);
  });

  it("actualizar_telefono_cliente valida el formato (3.15)", async () => {
    const c = await crearCliente("Tel");
    const mal = await empleado.rpc("actualizar_telefono_cliente", { p_cliente: c, p_telefono: "11 5303-8409" });
    expect(mal.error?.message).toBe("telefono_invalido");
    const bien = await empleado.rpc("actualizar_telefono_cliente", { p_cliente: c, p_telefono: "+5491153038409" });
    expect(bien.error).toBeNull();
  });
});

describe("tandas, camión y prueba hidráulica (fase 3)", () => {
  async function mover(quien: Cliente, tubo: string, tipo: TipoMovimiento, extra: Record<string, unknown> = {}) {
    return quien.rpc("registrar_movimiento", { p_tubo: tubo, p_tipo: tipo, p_idempotency: randomUUID(), ...extra });
  }

  it("tanda a recarga: sale, vuelve incompleta y se cierra sola al volver todos (4.6–4.8)", async () => {
    const negado = await empleado.rpc("armar_tanda", { p_tipo: "recarga" });
    expect(negado.error?.message).toBe("sin_permiso");
    const { data: tanda, error } = await duenio.rpc("armar_tanda", { p_tipo: "recarga", p_destino: "Proveedor prueba" });
    expect(error).toBeNull();
    tandas.push(String(tanda));
    const ts = await Promise.all(["R1", "R2", "R3"].map((s) => crearTubo(s, "galpon_vacio")));
    for (const t of ts) expect((await mover(duenio, t, "envio_recarga", { p_tanda: tanda })).error).toBeNull();
    const { data: enRecarga } = await admin.from("tubos").select("estado").in("id", ts);
    expect(enRecarga?.every((t) => t.estado === "recarga")).toBe(true);

    await mover(duenio, ts[0]!, "vuelta_recarga", { p_tanda: tanda });
    await mover(duenio, ts[1]!, "vuelta_recarga", { p_tanda: tanda });
    let { data: t1 } = await admin.from("tandas").select("cerrada").eq("id", String(tanda)).single();
    expect(t1?.cerrada).toBe(false);
    await mover(duenio, ts[2]!, "vuelta_recarga", { p_tanda: tanda });
    ({ data: t1 } = await admin.from("tandas").select("cerrada").eq("id", String(tanda)).single());
    expect(t1?.cerrada).toBe(true);
    const { data: llenos } = await admin.from("tubos").select("estado").in("id", ts);
    expect(llenos?.every((t) => t.estado === "galpon_lleno")).toBe(true);
  });

  it("no manda a recarga un tubo que está en un cliente (4.10)", async () => {
    const c = await crearCliente("Recarga");
    const t = await crearTubo("RC");
    await mover(duenio, t, "entrega", { p_cliente: c });
    const r = await mover(duenio, t, "envio_recarga");
    expect(r.error?.message).toBe("transicion_invalida");
  });

  it("tanda a prueba: la vuelta exige fecha y guarda el certificado (4.9)", async () => {
    const { data: tanda } = await duenio.rpc("armar_tanda", { p_tipo: "prueba" });
    tandas.push(String(tanda));
    const t = await crearTubo("PH");
    await mover(duenio, t, "envio_prueba", { p_tanda: tanda });
    const sinFecha = await mover(duenio, t, "vuelta_prueba", { p_tanda: tanda });
    expect(sinFecha.error?.message).toBe("falta_fecha_prueba");
    const r = await mover(duenio, t, "vuelta_prueba", { p_tanda: tanda, p_ph_nueva: "2026-12-01", p_certificado_path: `${String(tanda)}/x.jpg` });
    expect(r.error).toBeNull();
    const { data } = await admin.from("tubos").select("estado, ph_vence, certificado_path").eq("id", t).single();
    expect(data).toEqual({ estado: "galpon_vacio", ph_vence: "2031-12-01", certificado_path: `${String(tanda)}/x.jpg` });
    const { data: td } = await admin.from("tandas").select("cerrada").eq("id", String(tanda)).single();
    expect(td?.cerrada).toBe(true);
  });

  it("camión: carga, entrega, retiro, baja y cierre con faltante (4.11–4.14)", async () => {
    const c = await crearCliente("Camion");
    const [a, b, d] = await Promise.all([crearTubo("CA"), crearTubo("CB"), crearTubo("CD")]);
    for (const t of [a, b, d]) expect((await mover(empleado, t!, "carga_camion")).error).toBeNull();
    await mover(empleado, a!, "entrega", { p_cliente: c });
    await mover(empleado, a!, "retiro", { p_cliente: c });

    const { data: estado } = await empleado.rpc("estado_camion");
    const arriba = (estado as { arriba: { tubo_id: string; lleno: boolean }[] }).arriba.filter((x) => [a, b, d].includes(x.tubo_id));
    expect(arriba.find((x) => x.tubo_id === a)?.lleno).toBe(false);
    expect(arriba.filter((x) => x.lleno)).toHaveLength(2);
    expect((estado as { salio_con: number }).salio_con).toBeGreaterThanOrEqual(3);

    await mover(empleado, a!, "descarga_camion");
    await mover(empleado, b!, "descarga_camion");
    const { data: ests } = await admin.from("tubos").select("id, estado").in("id", [a!, b!]);
    expect(ests?.find((x) => x.id === a)?.estado).toBe("galpon_vacio");
    expect(ests?.find((x) => x.id === b)?.estado).toBe("galpon_lleno");

    const { data: cierre, error } = await empleado.rpc("cerrar_jornada");
    expect(error).toBeNull();
    const ci = cierre as { jornada_id: string; faltantes: { tubo_id: string }[] };
    jornadas.push(ci.jornada_id);
    expect(ci.faltantes.map((f) => f.tubo_id)).toContain(d);
    const { data: j } = await admin.from("jornadas_camion").select("cerrada, faltantes").eq("id", ci.jornada_id).single();
    expect(j?.cerrada).toBe(true);
    // Se baja el faltante para no dejarlo arriba.
    await mover(empleado, d!, "descarga_camion");
  });

  it("cambiar la fecha de prueba queda auditado con quién y por qué (4.4)", async () => {
    const t = await crearTubo("AU");
    expect((await empleado.rpc("actualizar_ph", { p_tubo: t, p_fecha: "2022-01-15" })).error?.message).toBe("sin_permiso");
    expect((await duenio.rpc("actualizar_ph", { p_tubo: t, p_fecha: "2099-01-01" })).error?.message).toBe("fecha_invalida");
    const r = await duenio.rpc("actualizar_ph", { p_tubo: t, p_fecha: "2022-01-15", p_motivo: "Corrijo la fecha" });
    expect(r.data).toBe("2027-01-15");
    const { data: yo } = await duenio.auth.getUser();
    const { data: aud } = await admin.from("auditoria").select("motivo, usuario_id").eq("registro_id", t).eq("motivo", "Corrijo la fecha");
    expect(aud?.[0]?.usuario_id).toBe(yo.user?.id);
  });
});
