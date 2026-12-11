import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { IDS, clienteAdmin, clienteComo, type Cliente } from "./ayuda";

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
  [duenio, empleado] = await Promise.all([clienteComo("duenio"), clienteComo("empleado")]);
});

afterAll(async () => {
  const { data: rem } = await admin.from("remitos").select("id, visita_id").in("cliente_id", clientes);
  const remitos = (rem ?? []).map((r) => r.id);
  if (remitos.length) {
    await admin.from("remito_items").delete().in("remito_id", remitos);
    await admin.from("remitos").delete().in("id", remitos);
  }
  if (tubos.length) {
    await admin.from("estadias").delete().in("tubo_id", tubos);
    await admin.from("tanda_items").delete().in("tubo_id", tubos);
    await admin.from("movimientos").delete().in("tubo_id", tubos);
    await admin.from("tubos").delete().in("id", tubos);
  }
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
