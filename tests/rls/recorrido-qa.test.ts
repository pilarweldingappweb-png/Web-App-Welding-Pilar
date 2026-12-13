import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { IDS, clienteAdmin, clienteComo, type Cliente } from "./ayuda";

/**
 * Revisión de QA (13/12): retiros pedidos con más tubos de los que tiene el cliente, quitar y marcar
 * paradas, y "Lo retiro lleno". Contra la base real.
 */

const admin = clienteAdmin();
let duenio: Cliente;
let empleado: Cliente;
const marca = `RQ${Date.now()}`;
let cliente = "";
let sinTubos = "";
const tubos: string[] = [];

async function crearTuboEnCliente(sufijo: string, clienteId: string) {
  const { data, error } = await admin
    .from("tubos")
    .insert({ codigo: `${marca}${sufijo}`, gas_id: IDS.gasOxigeno, estado: "cliente", cliente_id: clienteId, ph_ultima: "2025-01-01" })
    .select("id")
    .single();
  if (error) throw error;
  tubos.push(data.id);
  const { data: m } = await admin.from("movimientos").insert({ tubo_id: data.id, tipo: "entrega", cliente_id: clienteId }).select("id").single();
  await admin.from("estadias").insert({ tubo_id: data.id, cliente_id: clienteId, desde: "2026-12-01", mov_entrega_id: m?.id });
  return data.id;
}

beforeAll(async () => {
  [duenio, empleado] = await Promise.all([clienteComo("duenio"), clienteComo("empleado")]);
  const { data, error } = await admin
    .from("clientes")
    .insert([{ nombre: `${marca} Con uno` }, { nombre: `${marca} Sin tubos` }])
    .select("id, nombre");
  if (error) throw error;
  cliente = data.find((c) => c.nombre.endsWith("Con uno"))!.id;
  sinTubos = data.find((c) => c.nombre.endsWith("Sin tubos"))!.id;
  await crearTuboEnCliente("A", cliente);
});

afterAll(async () => {
  const clientes = [cliente, sinTubos];
  await admin.from("paradas").delete().in("cliente_id", clientes);
  await admin.from("pedidos").delete().in("cliente_id", clientes);
  await admin.from("visitas").delete().in("cliente_id", clientes);
  await admin.from("estadias").delete().in("tubo_id", tubos);
  await admin.from("movimientos").delete().in("tubo_id", tubos);
  await admin.from("tubos").delete().in("id", tubos);
  await admin.from("clientes_alquiler_hist").delete().in("cliente_id", clientes);
  await admin.from("clientes").delete().in("id", clientes);
});

describe("recorrido (QA)", () => {
  it("un retiro no puede pedir más tubos de los que tiene el cliente", async () => {
    const mas = await duenio.from("pedidos").insert({ cliente_id: cliente, tipo: "retiro", cantidad: 2 });
    expect(mas.error?.message).toBe("retiro_mas_que_tubos");
    const ninguno = await duenio.from("pedidos").insert({ cliente_id: sinTubos, tipo: "retiro", cantidad: 1 });
    expect(ninguno.error?.message).toBe("retiro_sin_tubos");
    // Una entrega no se limita: se llevan tubos nuevos.
    const entrega = await duenio.from("pedidos").insert({ cliente_id: sinTubos, tipo: "entrega", cantidad: 3 }).select("id").single();
    expect(entrega.error).toBeNull();
    const ok = await duenio.from("pedidos").insert({ cliente_id: cliente, tipo: "retiro", cantidad: 1 }).select("id").single();
    expect(ok.error).toBeNull();
    // Cambiar la cantidad también se controla.
    const cambio = await duenio.from("pedidos").update({ cantidad: 5 }).eq("id", ok.data!.id);
    expect(cambio.error?.message).toBe("retiro_mas_que_tubos");
  });

  it("marcar una parada como hecha cierra su pedido; quitarla borra el pedido pendiente; el empleado no puede", async () => {
    const { data: pedido } = await duenio.from("pedidos").insert({ cliente_id: sinTubos, tipo: "entrega", cantidad: 1 }).select("id").single();
    const { data: parada, error } = await duenio.rpc("sumar_parada", { p_cliente: sinTubos, p_pedido: pedido!.id });
    expect(error).toBeNull();

    const ajeno = await empleado.rpc("marcar_parada", { p_id: parada!, p_hecha: true });
    expect(ajeno.error?.message).toBe("sin_permiso");
    expect((await empleado.rpc("quitar_parada", { p_id: parada! })).error?.message).toBe("sin_permiso");

    expect((await duenio.rpc("marcar_parada", { p_id: parada!, p_hecha: true })).error).toBeNull();
    const { data: p1 } = await admin.from("pedidos").select("hecho").eq("id", pedido!.id).single();
    expect(p1?.hecho).toBe(true);
    expect((await duenio.rpc("marcar_parada", { p_id: parada!, p_hecha: false })).error).toBeNull();

    expect((await duenio.rpc("quitar_parada", { p_id: parada! })).error).toBeNull();
    const { data: quedan } = await admin.from("paradas").select("id").eq("id", parada!);
    expect(quedan).toEqual([]);
    const { data: ped } = await admin.from("pedidos").select("id").eq("id", pedido!.id);
    expect(ped).toEqual([]);
    expect((await duenio.rpc("quitar_parada", { p_id: parada! })).error?.message).toBe("no_existe");
  });

  it("«Lo retiro lleno»: cierra la estadía como un retiro y el tubo vuelve lleno", async () => {
    const tubo = await crearTuboEnCliente("B", cliente);
    const { data, error } = await duenio.rpc("retirar_lleno", { p_tubo: tubo, p_cliente: cliente });
    expect(error).toBeNull();
    const r = data as { estado: string };
    const { data: t } = await admin.from("tubos").select("estado, cliente_id").eq("id", tubo).single();
    expect(t?.cliente_id).toBeNull();
    if (r.estado === "camion") {
      // Con día de camión abierto queda arriba; un ajuste deja constancia de que va lleno.
      const { data: ult } = await admin.from("movimientos").select("tipo").eq("tubo_id", tubo).order("ocurrido_en", { ascending: false }).limit(1).single();
      expect(ult?.tipo).toBe("ajuste");
    } else {
      expect(r.estado).toBe("galpon_lleno");
      expect(t?.estado).toBe("galpon_lleno");
    }
    const { data: est } = await admin.from("estadias").select("hasta").eq("tubo_id", tubo).single();
    expect(est?.hasta).not.toBeNull();
    const { data: mov } = await admin.from("movimientos").select("notas").eq("tubo_id", tubo).eq("tipo", "retiro").single();
    expect(mov?.notas).toContain("lleno");
  });
});
