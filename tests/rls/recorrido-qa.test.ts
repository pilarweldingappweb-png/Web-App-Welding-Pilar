import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { IDS, clienteAdmin, clienteComo, type Cliente } from "./ayuda";
import { hoyAr } from "@/lib/fechas";
import { sumarDias } from "@/lib/hoja-de-vida";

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
  // Un lleno con la prueba al día en el galpón, para que haya algo para llevar.
  const { data: lleno, error: e2 } = await admin
    .from("tubos")
    .insert({ codigo: `${marca}L`, gas_id: IDS.gasOxigeno, estado: "galpon_lleno", ph_ultima: "2025-01-01" })
    .select("id")
    .single();
  if (e2) throw e2;
  tubos.push(lleno.id);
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
    // Una entrega no puede pedir más llenos de los que hay para llevar (QA 13/12).
    const { data: llenos } = await duenio.rpc("llenos_para_entregar");
    expect(llenos).toBeGreaterThanOrEqual(1);
    const demas = await duenio.from("pedidos").insert({ cliente_id: sinTubos, tipo: "entrega", cantidad: llenos! + 1 });
    expect(demas.error?.message).toBe("entrega_mas_que_llenos");
    const entrega = await duenio.from("pedidos").insert({ cliente_id: sinTubos, tipo: "entrega", cantidad: 1 }).select("id").single();
    expect(entrega.error).toBeNull();
    await admin.from("pedidos").delete().eq("id", entrega.data!.id);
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

describe("avisos y tandas (QA 13/12)", () => {
  it("posponer un tubo parado lo saca de los avisos; «Ya lo sé» vale mientras siga en esa estadía; el empleado no puede", async () => {
    const tubo = await crearTuboEnCliente("P", cliente);
    // 70 días en el cliente.
    const desde = sumarDias(hoyAr(), -70);
    await admin.from("estadias").update({ desde }).eq("tubo_id", tubo);
    const parado = async () => ((await duenio.from("v_avisos").select("tipo, tubo_id, en_recorrido").eq("tipo", "parado").eq("tubo_id", tubo)).data ?? []);
    expect(await parado()).toHaveLength(1);

    expect((await empleado.rpc("posponer_aviso", { p_tubo: tubo, p_dias: 7 })).error?.message).toBe("sin_permiso");
    expect((await duenio.rpc("posponer_aviso", { p_tubo: tubo, p_dias: 7 })).error).toBeNull();
    expect(await parado()).toHaveLength(0);
    // Vencido el plazo, vuelve.
    await admin.from("avisos_pospuestos").update({ hasta: hoyAr() }).eq("tubo_id", tubo);
    expect(await parado()).toHaveLength(1);
    // "Ya lo sé": no vuelve mientras siga en esa estadía; con otra estadía, sí.
    expect((await duenio.rpc("posponer_aviso", { p_tubo: tubo })).error).toBeNull();
    expect(await parado()).toHaveLength(0);
    await admin.from("avisos_pospuestos").update({ desde: "2000-01-01" }).eq("tubo_id", tubo);
    expect(await parado()).toHaveLength(1);

    // Con el cliente en el recorrido de hoy, el aviso sigue pero marcado.
    const { data: parada } = await duenio.rpc("sumar_parada", { p_cliente: cliente });
    expect((await parado())[0]?.en_recorrido).toBe(true);
    await duenio.rpc("quitar_parada", { p_id: parada! });
  });

  it("un tubo que ya está en prueba hidráulica no avisa la prueba vencida", async () => {
    const { data: t } = await admin
      .from("tubos")
      .insert({ codigo: `${marca}V`, gas_id: IDS.gasOxigeno, estado: "galpon_vacio", ph_ultima: "2015-01-01" })
      .select("id")
      .single();
    tubos.push(t!.id);
    const vencida = async () => ((await duenio.from("v_avisos").select("tipo").eq("tipo", "ph_vencida").eq("tubo_id", t!.id)).data ?? []);
    expect(await vencida()).toHaveLength(1);
    await admin.from("tubos").update({ estado: "prueba" }).eq("id", t!.id);
    expect(await vencida()).toHaveLength(0);
  });

  it("una tanda vacía se puede borrar; con tubos, no", async () => {
    const { data: id } = await duenio.rpc("armar_tanda", { p_tipo: "prueba" });
    expect((await empleado.rpc("borrar_tanda_vacia", { p_id: id! })).error?.message).toBe("sin_permiso");
    const { data: id2 } = await duenio.rpc("armar_tanda", { p_tipo: "prueba" });
    await admin.from("tanda_items").insert({ tanda_id: id2!, tubo_id: tubos[0]! });
    expect((await duenio.rpc("borrar_tanda_vacia", { p_id: id2! })).error?.message).toBe("tanda_con_tubos");
    await admin.from("tanda_items").delete().eq("tanda_id", id2!);
    await admin.from("tandas").delete().eq("id", id2!);
    expect((await duenio.rpc("borrar_tanda_vacia", { p_id: id! })).error).toBeNull();
    expect((await admin.from("tandas").select("id").eq("id", id!)).data).toEqual([]);
  });
});
