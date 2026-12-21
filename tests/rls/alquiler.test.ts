import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { clienteAdmin, clienteComo, type Cliente } from "./ayuda";

/**
 * Casos A–H de §8.2 y pruebas 5.6, 5.7, 5.8, 5.12 y 5.13: alquiler por mes vencido y acarreo por entrega.
 * Alquiler $22.680 y acarreo $6.440 (tarifas del seed desde 2026-01-01).
 */

const admin = clienteAdmin();
let duenio: Cliente;
let empleado: Cliente;
const marca = `ALQ ${Date.now()}`;
const GASES = {
  argon: "00000000-0000-4000-a000-000000000001",
  mix20: "00000000-0000-4000-a000-000000000002",
  co2: "00000000-0000-4000-a000-000000000003",
  nitrogeno: "00000000-0000-4000-a000-000000000004",
  oxigeno: "00000000-0000-4000-a000-000000000005",
} as const;
// Cobro calculado como si fuera el 5 de enero de 2027: diciembre ya cerró.
const HOY = "2027-01-05";
const clientes: Record<"taller" | "cerveceria" | "glo" | "herreria", string> = { taller: "", cerveceria: "", glo: "", herreria: "" };
const tubos: string[] = [];

async function crearCliente(nombre: string, paga: boolean): Promise<string> {
  const { data, error } = await admin.from("clientes").insert({ nombre: `${marca} ${nombre}`, paga_alquiler: paga }).select("id").single();
  if (error) throw error;
  // La condición vale desde principios de año: se reemplaza la que registró el trigger desde hoy
  // (si quedaba, a partir del 15/12 pisaba el cambio de condición que prueban los casos).
  await admin.from("clientes_alquiler_hist").delete().eq("cliente_id", data.id);
  await admin.from("clientes_alquiler_hist").insert({ cliente_id: data.id, paga_alquiler: paga, desde: "2026-01-01" });
  return data.id;
}

/** Tubo con una entrega (y retiro, si hay) en las fechas del caso. */
async function caso(nombre: string, gas: string, cliente: string, entrega: string, retiro: string | null) {
  const { data: t, error } = await admin
    .from("tubos")
    .insert({ codigo: `${marca.replace(/\s/g, "")}-${nombre}`, gas_id: gas, estado: "galpon_lleno", ph_ultima: "2024-01-01" })
    .select("id")
    .single();
  if (error) throw error;
  tubos.push(t.id);
  const { data: m, error: e1 } = await admin
    .from("movimientos")
    .insert({ tubo_id: t.id, tipo: "entrega", cliente_id: cliente, ocurrido_en: `${entrega}T12:00:00-03:00` })
    .select("id")
    .single();
  if (e1) throw e1;
  const { error: e2 } = await admin
    .from("estadias")
    .insert({ tubo_id: t.id, cliente_id: cliente, desde: entrega, hasta: retiro, mov_entrega_id: m.id });
  if (e2) throw e2;
  if (retiro) {
    await admin.from("movimientos").insert({ tubo_id: t.id, tipo: "retiro", cliente_id: cliente, ocurrido_en: `${retiro}T12:00:00-03:00` });
  }
}

type FilaCobro = { cliente_id: string; importe_acarreo: number; importe_alquiler: number; total: number; acarreos: unknown[]; alquileres: { codigo: string; cumplido: string }[] };

async function cobro(anio: number, mes: number): Promise<Map<string, FilaCobro>> {
  const { data, error } = await duenio.rpc("cobro_mes", { p_anio: anio, p_mes: mes, p_hoy: HOY });
  if (error) throw error;
  const filas = (data as { clientes: FilaCobro[] }).clientes;
  return new Map(filas.filter((f) => Object.values(clientes).includes(f.cliente_id)).map((f) => [f.cliente_id, f]));
}

const total = (m: Map<string, FilaCobro>) => [...m.values()].reduce((a, f) => a + Number(f.total), 0);

beforeAll(async () => {
  [duenio, empleado] = await Promise.all([clienteComo("duenio"), clienteComo("empleado")]);
  clientes.taller = await crearCliente("Taller Ruta 3", true);
  clientes.cerveceria = await crearCliente("Cervecería Sur", true);
  clientes.glo = await crearCliente("GLO Industrial", false);
  clientes.herreria = await crearCliente("Herrería López", false);
  await caso("A", GASES.oxigeno, clientes.taller, "2026-11-01", "2026-12-15");
  await caso("B", GASES.nitrogeno, clientes.taller, "2026-11-20", null);
  await caso("C", GASES.argon, clientes.cerveceria, "2026-11-01", null);
  await caso("D", GASES.oxigeno, clientes.taller, "2026-12-05", "2026-12-20");
  await caso("E", GASES.mix20, clientes.taller, "2026-10-15", null);
  await caso("F", GASES.oxigeno, clientes.glo, "2026-12-10", "2026-12-10");
  await caso("G", GASES.co2, clientes.glo, "2026-09-01", null);
  await caso("H", GASES.oxigeno, clientes.cerveceria, "2026-10-20", "2026-12-04");
  await caso("GLO1", GASES.oxigeno, clientes.glo, "2026-12-03", null);
  await caso("GLO2", GASES.oxigeno, clientes.glo, "2026-12-03", null);
});

afterAll(async () => {
  await admin.from("negocio_config").update({ periodos_sin_cargo: 0 }).eq("id", 1);
  await admin.from("estadias").delete().in("tubo_id", tubos);
  await admin.from("movimientos").delete().in("tubo_id", tubos);
  await admin.from("tubos").delete().in("id", tubos);
  const ids = Object.values(clientes).filter(Boolean);
  await admin.from("clientes_alquiler_hist").delete().in("cliente_id", ids);
  await admin.from("clientes").delete().in("id", ids);
});

describe("cobro del mes (§8.2, §8.9)", () => {
  it("solo el dueño lo ve", async () => {
    const r = await empleado.rpc("cobro_mes", { p_anio: 2026, p_mes: 12 });
    expect(r.error?.message).toBe("sin_permiso");
  });

  it("5.6 · cada caso da los meses de la tabla", async () => {
    const { data, error } = await duenio.rpc("cargos_alquiler", { p_anio: 2026, p_mes: 12, p_hoy: HOY });
    expect(error).toBeNull();
    const nuestros = (data ?? []).filter((f) => f.codigo.startsWith(marca.replace(/\s/g, "")));
    const meses = nuestros.map((f) => `${f.codigo.split("-").at(-1)} ${f.cumplido}`).sort();
    expect(meses).toEqual(["A 2026-12-01", "B 2026-12-20", "C 2026-12-01", "C 2026-12-31", "E 2026-12-14"]);
    const nov = await duenio.rpc("cargos_alquiler", { p_anio: 2026, p_mes: 11, p_hoy: HOY });
    const mesesNov = (nov.data ?? []).filter((f) => f.codigo.startsWith(marca.replace(/\s/g, ""))).map((f) => `${f.codigo.split("-").at(-1)} ${f.cumplido}`).sort();
    expect(mesesNov).toEqual(["E 2026-11-14", "H 2026-11-19"]);
  });

  it("5.7 · diciembre: Taller $74.480, Cervecería $45.360, GLO $19.320, Herrería $0, total $139.160", async () => {
    const m = await cobro(2026, 12);
    expect(Number(m.get(clientes.taller)?.importe_alquiler)).toBe(68040);
    expect(Number(m.get(clientes.taller)?.total)).toBe(74480);
    expect(Number(m.get(clientes.cerveceria)?.total)).toBe(45360);
    expect(Number(m.get(clientes.glo)?.total)).toBe(19320);
    expect(Number(m.get(clientes.glo)?.importe_alquiler)).toBe(0);
    expect(m.get(clientes.herreria)).toBeUndefined();
    expect(total(m)).toBe(139160);
  });

  it("5.8 · noviembre: Taller $35.560, Cervecería $29.120, total $64.680", async () => {
    const m = await cobro(2026, 11);
    expect(Number(m.get(clientes.taller)?.total)).toBe(35560);
    expect(Number(m.get(clientes.cerveceria)?.total)).toBe(29120);
    expect(total(m)).toBe(64680);
  });

  it("5.12 · acarreo: una vez por entrega, también a quien no paga alquiler; el retiro no suma", async () => {
    const m = await cobro(2026, 12);
    expect(m.get(clientes.glo)?.acarreos).toHaveLength(3);
    expect(m.get(clientes.taller)?.acarreos).toHaveLength(1);
    expect(m.get(clientes.cerveceria)?.acarreos).toHaveLength(0);
  });

  it("5.13 · con 1 mes sin cargo, el alquiler de diciembre baja de $113.400 a $45.360", async () => {
    const alquiler = async () => [...(await cobro(2026, 12)).values()].reduce((a, f) => a + Number(f.importe_alquiler), 0);
    expect(await alquiler()).toBe(113400);
    await admin.from("negocio_config").update({ periodos_sin_cargo: 1 }).eq("id", 1);
    try {
      expect(await alquiler()).toBe(45360);
    } finally {
      await admin.from("negocio_config").update({ periodos_sin_cargo: 0 }).eq("id", 1);
    }
    expect(await alquiler()).toBe(113400);
  });

  it("si el cliente deja de pagar alquiler, los meses que se cumplen después no cobran (§8.2)", async () => {
    await admin.from("clientes_alquiler_hist").insert({ cliente_id: clientes.cerveceria, paga_alquiler: false, desde: "2026-12-15" });
    try {
      const m = await cobro(2026, 12);
      // C: el 1/12 cobra; el 31/12 ya no.
      expect(Number(m.get(clientes.cerveceria)?.total)).toBe(22680);
    } finally {
      await admin.from("clientes_alquiler_hist").delete().eq("cliente_id", clientes.cerveceria).eq("desde", "2026-12-15");
    }
  });

  it("5.10 · un precio nuevo desde una fecha no cambia lo anterior", async () => {
    const { data: nuevas, error } = await admin
      .from("tarifas")
      .insert([
        { concepto: "alquiler_mes", precio: 25000, vigente_desde: "2026-12-16" },
        { concepto: "acarreo", precio: 7000, vigente_desde: "2026-12-16" },
      ])
      .select("id");
    if (error) throw error;
    try {
      await caso("I", GASES.oxigeno, clientes.herreria, "2026-12-20", null);
      const { data: alq } = await duenio.rpc("cargos_alquiler", { p_anio: 2026, p_mes: 12, p_hoy: HOY });
      const precio = (c: string) => alq?.find((f) => f.codigo.endsWith(`-${c}`))?.precio;
      expect(Number(precio("A"))).toBe(22680); // se cumplió el 1/12
      expect(Number(precio("B"))).toBe(25000); // se cumplió el 20/12
      const { data: aca } = await duenio.rpc("cargos_acarreo", { p_anio: 2026, p_mes: 12 });
      const acarreo = (c: string) => aca?.find((f) => f.codigo.endsWith(`-${c}`))?.precio;
      expect(Number(acarreo("D"))).toBe(6440);
      expect(Number(acarreo("I"))).toBe(7000);
    } finally {
      await admin.from("tarifas").delete().in("id", (nuevas ?? []).map((t) => t.id));
    }
  });
});
