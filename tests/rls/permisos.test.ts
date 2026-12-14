import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { IDS, clienteAdmin, clienteAnonimo, clienteComo, type Cliente } from "./ayuda";

/**
 * §12.2 y prueba 7.10: con la sesión del empleado la base no devuelve facturas, pagos, saldos,
 * estadías ni auditoría; nadie modifica movimientos; el pago del empleado queda a confirmar.
 */

let duenio: Cliente;
let empleado: Cliente;
const admin = clienteAdmin();

// Datos temporales de este archivo (se borran al final con la service role).
const marca = `RLS ${Date.now()}`;
let clienteId = "";
let facturaId = "";
const pagos: string[] = [];

beforeAll(async () => {
  [duenio, empleado] = await Promise.all([clienteComo("duenio"), clienteComo("empleado")]);
  const { data: c, error } = await admin.from("clientes").insert({ nombre: marca }).select("id").single();
  if (error) throw error;
  clienteId = c.id;
  const { data: f, error: ef } = await admin
    .from("facturas")
    .insert({ cliente_id: clienteId, numero: "RLS-1", fecha: "2026-11-01", vencimiento: "2026-11-10", importe: 50000 })
    .select("id")
    .single();
  if (ef) throw ef;
  facturaId = f.id;
});

afterAll(async () => {
  if (pagos.length) await admin.from("pagos").delete().in("id", pagos);
  if (facturaId) await admin.from("facturas").delete().eq("id", facturaId);
  if (clienteId) {
    await admin.from("clientes_alquiler_hist").delete().eq("cliente_id", clienteId);
    await admin.from("clientes").delete().eq("id", clienteId);
  }
});

const TABLAS_PRIVADAS = [
  "facturas",
  "pagos",
  "pago_aplicaciones",
  "estadias",
  "auditoria",
  "negocio_config",
  "tarifas",
  "clientes",
  "clientes_alquiler_hist",
  "tubos",
  "movimientos",
  "tandas",
  "pedidos",
] as const;

describe("empleado", () => {
  it.each(TABLAS_PRIVADAS)("no ve nada de %s", async (tabla) => {
    const { data, error } = await empleado.from(tabla).select("*").limit(5);
    // Sin políticas para él: vacío (o error de permiso), nunca filas.
    expect(error ? [] : data).toEqual([]);
  });

  it("de paradas ve solo las del recorrido de hoy (Fase 6), nunca las de otros días", async () => {
    const { data: hoy } = await empleado.rpc("hoy_ar");
    const { data, error } = await empleado.from("paradas").select("fecha").limit(50);
    expect(error).toBeNull();
    expect((data ?? []).filter((p) => p.fecha !== hoy)).toEqual([]);
  });

  it.each(["v_factura_estado", "v_cliente_saldo"] as const)("no ve saldos en %s", async (vista) => {
    const { data, error } = await empleado.from(vista).select("*").limit(5);
    expect(error ? [] : data).toEqual([]);
  });

  it("ve tubos, clientes y gases por las vistas públicas, sin montos", async () => {
    const tubos = await empleado.from("v_tubo_publico").select("*").limit(3);
    expect(tubos.error).toBeNull();
    expect(tubos.data?.length).toBeGreaterThan(0);
    const clientes = await empleado.from("v_cliente_publico").select("*").limit(3);
    expect(clientes.error).toBeNull();
    expect(clientes.data?.length).toBeGreaterThan(0);
    expect(Object.keys(clientes.data?.[0] ?? {})).not.toContain("paga_alquiler");
    const gases = await empleado.from("tipos_gas").select("*");
    expect(gases.data?.length).toBeGreaterThanOrEqual(6);
  });

  it("no puede escribir directo en tubos ni clientes", async () => {
    const { error } = await empleado.from("clientes").insert({ nombre: "Intruso" });
    expect(error).not.toBeNull();
    const { data } = await empleado.from("tubos").update({ estado: "baja" }).eq("id", IDS.tuboPhVencida).select();
    expect(data ?? []).toEqual([]);
  });

  it("no puede dar de baja ni mandar a recarga (solo entrega, retiro y camión)", async () => {
    const { error } = await empleado.rpc("registrar_movimiento", {
      p_tubo: IDS.tuboPhVencida,
      p_tipo: "baja",
      p_notas: "prueba",
    });
    expect(error?.message).toBe("sin_permiso");
  });

  it("no puede entregar un tubo con la prueba hidráulica vencida (2.15)", async () => {
    // Tubo propio: el de la semilla lo pueden haber mandado a prueba en las revisiones.
    const { data: t } = await admin
      .from("tubos")
      .insert({ codigo: `PV${Date.now()}`, gas_id: IDS.gasOxigeno, estado: "galpon_lleno", ph_ultima: "2015-01-01" })
      .select("id")
      .single();
    const { error } = await empleado.rpc("registrar_movimiento", {
      p_tubo: t!.id,
      p_tipo: "entrega",
      p_cliente: IDS.glo,
    });
    expect(error?.message).toBe("ph_vencida");
    await admin.from("tubos").delete().eq("id", t!.id);
  });

  it("su pago queda a confirmar y no cambia el saldo hasta que el dueño lo confirma (§8.3)", async () => {
    const { data: id, error } = await empleado.rpc("registrar_pago", {
      p_cliente: clienteId,
      p_importe: 10000,
      p_medio: "efectivo",
    });
    expect(error).toBeNull();
    pagos.push(String(id));

    const { data: pago } = await duenio.from("pagos").select("estado").eq("id", String(id)).single();
    expect(pago?.estado).toBe("a_confirmar");
    const antes = await duenio.from("v_cliente_saldo").select("saldo").eq("cliente_id", clienteId).single();
    expect(Number(antes.data?.saldo)).toBe(50000);

    // El empleado no puede confirmarlo.
    const intento = await empleado.rpc("confirmar_pago", { p_pago: String(id) });
    expect(intento.error?.message).toBe("sin_permiso");

    const conf = await duenio.rpc("confirmar_pago", { p_pago: String(id) });
    expect(conf.error).toBeNull();
    const despues = await duenio.from("v_cliente_saldo").select("saldo").eq("cliente_id", clienteId).single();
    expect(Number(despues.data?.saldo)).toBe(40000);
  });
});

describe("movimientos y auditoría", () => {
  it.each(["duenio", "empleado"] as const)("%s no puede modificar ni borrar movimientos", async (rol) => {
    const cliente = rol === "duenio" ? duenio : empleado;
    const upd = await cliente.from("movimientos").update({ notas: "trucho" }).not("id", "is", null);
    expect(upd.error?.code).toBe("42501");
    const del = await cliente.from("movimientos").delete().not("id", "is", null);
    expect(del.error?.code).toBe("42501");
    const delAud = await cliente.from("auditoria").delete().not("id", "is", null);
    expect(delAud.error?.code).toBe("42501");
  });

  it("el dueño no inserta movimientos a mano: van por registrar_movimiento", async () => {
    const { error } = await duenio
      .from("movimientos")
      .insert({ tubo_id: IDS.tuboPhVencida, tipo: "ajuste" });
    expect(error?.code).toBe("42501");
  });
});

describe("sin sesión", () => {
  it.each(["tubos", "clientes", "facturas", "remitos"] as const)("no ve %s", async (tabla) => {
    const { data, error } = await clienteAnonimo().from(tabla).select("*").limit(1);
    expect(error ? [] : data).toEqual([]);
  });
  it.each(["v_tubo_publico", "v_cliente_publico"] as const)("no ve %s", async (vista) => {
    const { data, error } = await clienteAnonimo().from(vista).select("*").limit(1);
    expect(error ? [] : data).toEqual([]);
  });
});
