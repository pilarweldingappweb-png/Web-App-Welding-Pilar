import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hoyAr } from "@/lib/fechas";
import { sumarDias } from "@/lib/hoja-de-vida";
import { IDS, clienteAdmin, clienteComo, type Cliente } from "./ayuda";

/** Avisos (§8.4, pruebas 8.1–8.8) y recorrido del día (8.9–8.13), contra la base real. */

const admin = clienteAdmin();
let duenio: Cliente;
let empleado: Cliente;
const marca = `AV${Date.now()}`;
const HOY = hoyAr();
const tubos: Record<"porVencer" | "vencida" | "parado" | "perdido", string> = { porVencer: "", vencida: "", parado: "", perdido: "" };
let cliente = "";
let tanda = "";
let jornada = "";
let factura = "";

/** ph_vence = ph_ultima + 5 años: para que venza en `dia`, la última prueba fue 5 años antes. */
const cincoAntes = (dia: string) => `${Number(dia.slice(0, 4)) - 5}${dia.slice(4)}`;
const ts = (dia: string) => `${dia}T12:00:00-03:00`;

async function crearTubo(nombre: string, phUltima: string, extra: { estado?: "cliente"; cliente_id?: string } = {}) {
  const { data, error } = await admin
    .from("tubos")
    .insert({ codigo: `${marca}${nombre}`, gas_id: IDS.gasOxigeno, ph_ultima: phUltima, ...extra })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

async function avisosDe(c: Cliente) {
  const { data, error } = await c.from("v_avisos").select("tipo, tubo_id, cliente_id, ref_id, dias");
  if (error) throw error;
  return data ?? [];
}
const tiene = (lista: Awaited<ReturnType<typeof avisosDe>>, tipo: string, id: string) =>
  lista.some((a) => a.tipo === tipo && (a.tubo_id === id || a.ref_id === id || a.cliente_id === id));

beforeAll(async () => {
  [duenio, empleado] = await Promise.all([clienteComo("duenio"), clienteComo("empleado")]);
  const { data: c, error } = await admin.from("clientes").insert({ nombre: `${marca} Cliente` }).select("id").single();
  if (error) throw error;
  cliente = c.id;
  const reciente = cincoAntes(sumarDias(HOY, 1000));
  tubos.porVencer = await crearTubo("A", cincoAntes(sumarDias(HOY, 20)));
  tubos.vencida = await crearTubo("B", cincoAntes(sumarDias(HOY, -1)));
  tubos.parado = await crearTubo("C", reciente, { estado: "cliente", cliente_id: cliente });
  tubos.perdido = await crearTubo("D", reciente);
  const { data: m } = await admin
    .from("movimientos")
    .insert({ tubo_id: tubos.parado, tipo: "entrega", cliente_id: cliente, ocurrido_en: ts(sumarDias(HOY, -70)) })
    .select("id")
    .single();
  await admin.from("estadias").insert({ tubo_id: tubos.parado, cliente_id: cliente, desde: sumarDias(HOY, -70), mov_entrega_id: m?.id });
  await admin.from("movimientos").insert({ tubo_id: tubos.perdido, tipo: "ajuste", ocurrido_en: ts(sumarDias(HOY, -130)) });
  // Los tubos recién creados tienen movimientos recientes del alta: se corren al pasado.
  await admin.from("tubos").update({ created_at: ts(sumarDias(HOY, -200)) }).in("id", [tubos.perdido]);
});

afterAll(async () => {
  const ids = Object.values(tubos).filter(Boolean);
  if (jornada) await admin.from("jornadas_camion").delete().eq("id", jornada);
  if (tanda) await admin.from("tandas").delete().eq("id", tanda);
  await admin.from("tanda_items").delete().in("tubo_id", ids);
  await admin.from("estadias").delete().in("tubo_id", ids);
  await admin.from("movimientos").delete().in("tubo_id", ids);
  await admin.from("tubos").delete().in("id", ids);
  await admin.from("paradas").delete().eq("cliente_id", cliente);
  await admin.from("pedidos").delete().eq("cliente_id", cliente);
  await admin.from("pagos").delete().eq("cliente_id", cliente);
  await admin.from("facturas").delete().eq("cliente_id", cliente);
  await admin.from("clientes_alquiler_hist").delete().eq("cliente_id", cliente);
  await admin.from("clientes").delete().eq("id", cliente);
});

describe("avisos (§8.4)", () => {
  it("8.1–8.4 · prueba por vencer y vencida, parado y sin movimientos; el empleado solo ve la vencida", async () => {
    const d = await avisosDe(duenio);
    expect(tiene(d, "ph_por_vencer", tubos.porVencer)).toBe(true);
    expect(tiene(d, "ph_vencida", tubos.vencida)).toBe(true);
    expect(tiene(d, "parado", tubos.parado)).toBe(true);
    expect(d.find((a) => a.tipo === "parado" && a.tubo_id === tubos.parado)?.dias).toBe(70);
    expect(tiene(d, "sin_movimiento", tubos.perdido)).toBe(true);
    expect(tiene(d, "sin_movimiento", tubos.parado)).toBe(false);

    const e = await avisosDe(empleado);
    expect(tiene(e, "ph_vencida", tubos.vencida)).toBe(true);
    expect(e.every((a) => a.tipo === "ph_vencida")).toBe(true);
  });

  it("8.5 · tanda atrasada y faltante del camión; el faltante se va cuando el tubo se vuelve a mover", async () => {
    const { data: t } = await admin
      .from("tandas")
      .insert({ tipo: "recarga", estado: "afuera", destino: `${marca} Linde`, salida: sumarDias(HOY, -10), vuelta_estimada: sumarDias(HOY, -1) })
      .select("id")
      .single();
    tanda = t!.id;
    await admin.from("tanda_items").insert({ tanda_id: tanda, tubo_id: tubos.porVencer });
    const { data: j } = await admin
      .from("jornadas_camion")
      .insert({ fecha: sumarDias(HOY, -1), cerrada: true, faltantes: [{ tubo_id: tubos.perdido, codigo: `${marca}D`, gas: "Oxígeno", lleno: true }] })
      .select("id, cerrada_en")
      .single();
    jornada = j!.id;
    expect(j?.cerrada_en).not.toBeNull();

    let d = await avisosDe(duenio);
    expect(tiene(d, "tanda_incompleta", tubos.porVencer)).toBe(true);
    expect(tiene(d, "faltante_camion", tubos.perdido)).toBe(true);

    // 8.8: aparece el tubo → se van el faltante y el "¿dónde está?".
    await admin.from("movimientos").insert({ tubo_id: tubos.perdido, tipo: "ajuste" });
    d = await avisosDe(duenio);
    expect(tiene(d, "faltante_camion", tubos.perdido)).toBe(false);
    expect(tiene(d, "sin_movimiento", tubos.perdido)).toBe(false);
  });

  it("8.6 · deuda vencida y pago a confirmar, solo para el dueño", async () => {
    const { data: f } = await duenio
      .from("facturas")
      .insert({ cliente_id: cliente, numero: `${marca}-1`, fecha: sumarDias(HOY, -40), vencimiento: sumarDias(HOY, -10), importe: 12000 })
      .select("id")
      .single();
    factura = f!.id;
    const p = await empleado.rpc("registrar_pago", { p_cliente: cliente, p_importe: 2000, p_medio: "efectivo" });
    expect(p.error).toBeNull();
    const d = await avisosDe(duenio);
    expect(tiene(d, "deuda_vencida", factura)).toBe(true);
    expect(tiene(d, "pago_a_confirmar", String(p.data))).toBe(true);
    const e = await avisosDe(empleado);
    expect(e.some((a) => a.tipo === "deuda_vencida" || a.tipo === "pago_a_confirmar")).toBe(false);
  });

  it("8.8 · registrar la prueba saca el aviso de vencida", async () => {
    const r = await duenio.rpc("actualizar_ph", { p_tubo: tubos.vencida, p_fecha: HOY });
    expect(r.error).toBeNull();
    expect(tiene(await avisosDe(duenio), "ph_vencida", tubos.vencida)).toBe(false);
  });

  it("anónimo no ve avisos", async () => {
    const { clienteAnonimo } = await import("./ayuda");
    const { data } = await clienteAnonimo().from("v_avisos").select("tipo");
    expect(data ?? []).toEqual([]);
  });
});

describe("recorrido del día", () => {
  it("8.9–8.13 · pedido, sumar parada sin repetir, ordenar, el empleado la ve y entregar la marca hecha", async () => {
    const { data: ped, error } = await duenio.from("pedidos").insert({ cliente_id: cliente, tipo: "entrega", nota: "Pidió por teléfono" }).select("id").single();
    expect(error).toBeNull();
    const a = await duenio.rpc("sumar_parada", { p_cliente: cliente, p_pedido: ped!.id });
    const b = await duenio.rpc("sumar_parada", { p_cliente: cliente });
    expect(a.error).toBeNull();
    expect(b.data).toBe(a.data);
    expect((await empleado.rpc("sumar_parada", { p_cliente: cliente })).error).not.toBeNull();

    const { data: otra } = await admin.from("paradas").insert({ destino: `${marca} Linde`, orden: 99 }).select("id").single();
    const ord = await duenio.rpc("ordenar_paradas", { p_ids: [otra!.id, String(a.data)] });
    expect(ord.error).toBeNull();
    const { data: ps } = await duenio.from("paradas").select("id, orden").in("id", [otra!.id, String(a.data)]).order("orden");
    expect(ps?.map((p) => p.id)).toEqual([otra!.id, String(a.data)]);
    await admin.from("paradas").delete().eq("id", otra!.id);

    const { data: vistas } = await empleado.from("paradas").select("id").eq("id", String(a.data));
    expect(vistas).toHaveLength(1);

    // Entregar un tubo en ese cliente → parada hecha y pedido cumplido.
    const r = await empleado.rpc("registrar_movimiento", { p_tubo: tubos.perdido, p_tipo: "entrega", p_cliente: cliente });
    expect(r.error).toBeNull();
    const { data: parada } = await duenio.from("paradas").select("hecha").eq("id", String(a.data)).single();
    expect(parada?.hecha).toBe(true);
    const { data: pedido } = await duenio.from("pedidos").select("hecho").eq("id", ped!.id).single();
    expect(pedido?.hecho).toBe(true);
  });
});
