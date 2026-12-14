import { afterAll, describe, expect, it } from "vitest";
import { problemasDeIntegridad } from "../integridad";
import { IDS, clienteAdmin, clienteComo } from "./ayuda";

const admin = clienteAdmin();
const marca = `INT${Date.now()}`;
let tubo = "";

afterAll(async () => {
  if (!tubo) return;
  await admin.from("movimientos").delete().eq("tubo_id", tubo);
  await admin.from("tubos").delete().eq("id", tubo);
});

describe("integridad de tubos (QA 14/12)", () => {
  it("encuentra un tubo en prueba sin tanda y uno que no coincide con su último movimiento", async () => {
    const { data } = await admin
      .from("tubos")
      .insert({ codigo: `${marca}WP`, gas_id: IDS.gasOxigeno, estado: "galpon_lleno", ph_ultima: "2024-01-01" })
      .select("id")
      .single();
    tubo = data!.id;
    await admin.from("movimientos").insert({ tubo_id: tubo, tipo: "alta", ocurrido_en: "2026-01-01T12:00:00Z" });
    expect((await problemasDeIntegridad(admin)).filter((p) => p.startsWith(marca))).toEqual([]);
    // Como quedaron P1088765WP y P1140210WP: "en prueba" sin tanda ni movimiento de salida.
    await admin.from("tubos").update({ estado: "prueba" }).eq("id", tubo);
    expect((await problemasDeIntegridad(admin)).filter((p) => p.startsWith(marca))).toEqual([
      `${marca}WP: está en prueba pero no está en ninguna tanda abierta`,
    ]);
    await admin.from("movimientos").insert({ tubo_id: tubo, tipo: "entrega" });
    expect((await problemasDeIntegridad(admin)).filter((p) => p.startsWith(marca))).toHaveLength(2);
  });

  it("el dueño y el empleado ven el mismo estado en todos los tubos (QA 14/12)", async () => {
    const [duenio, empleado] = [await clienteComo("duenio"), await clienteComo("empleado")];
    const base = (await admin.from("tubos").select("id, codigo, estado")).data ?? [];
    const delDuenio = new Map(((await duenio.from("tubos").select("id, estado")).data ?? []).map((t) => [t.id, t.estado]));
    const vistaDuenio = new Map(((await duenio.from("v_tubo_publico").select("id, estado")).data ?? []).map((t) => [t.id, t.estado]));
    const vistaEmpleado = new Map(((await empleado.from("v_tubo_publico").select("id, estado")).data ?? []).map((t) => [t.id, t.estado]));
    const distintos = base.filter((t) => delDuenio.get(t.id) !== t.estado || vistaDuenio.get(t.id) !== t.estado || vistaEmpleado.get(t.id) !== t.estado);
    expect(distintos.map((t) => t.codigo)).toEqual([]);
    expect(vistaEmpleado.size).toBe(base.length);
  });

  it("en la base no hay ningún tubo inconsistente", async () => {
    const problemas = (await problemasDeIntegridad(admin)).filter((p) => !p.startsWith(marca));
    expect(problemas).toEqual([]);
  });
});
