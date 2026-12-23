import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { IDS, clienteAdmin, clienteAnonimo, clienteComo, type Cliente } from "./ayuda";

/** Tubos de clientes (23/12): alta por los dos roles, de quién es y permisos. Borra solo lo que crea. */
const admin = clienteAdmin();
const marca = Date.now();
const clientes: string[] = [];
const tubos: string[] = [];
let duenio: Cliente;
let empleado: Cliente;

async function alta(c: Cliente, cliente: string, numero: string, confirmado = false) {
  const r = await c.rpc("alta_tubo_cliente", { p_cliente: cliente, p_gas: IDS.gasOxigeno, p_numero: numero, p_confirmado: confirmado, p_idempotency: randomUUID() });
  const d = r.data as { id: string; codigo: string } | null;
  if (d) tubos.push(d.id);
  return { error: r.error, d };
}

beforeAll(async () => {
  [duenio, empleado] = await Promise.all([clienteComo("duenio"), clienteComo("empleado")]);
  const { data, error } = await admin.from("clientes").insert([{ nombre: `TC ${marca} A` }, { nombre: `TC ${marca} B` }]).select("id");
  if (error) throw error;
  clientes.push(...data.map((c) => c.id));
});

afterAll(async () => {
  if (tubos.length) {
    await admin.from("estadias").delete().in("tubo_id", tubos);
    await admin.from("movimientos").delete().in("tubo_id", tubos);
    await admin.from("tubos").delete().in("id", tubos);
  }
  if (clientes.length) {
    await admin.from("clientes_alquiler_hist").delete().in("cliente_id", clientes);
    await admin.from("clientes").delete().in("id", clientes);
  }
});

describe("tubos de clientes", () => {
  it("el empleado lo carga; el mismo número en dos clientes son dos tubos", async () => {
    const a = await alta(empleado, clientes[0]!, `9${marca}`);
    expect(a.error).toBeNull();
    expect(a.d?.codigo).toBe(`9${marca}-C`);
    expect((await alta(empleado, clientes[0]!, `9${marca}`)).error?.message).toBe("duplicado");
    expect((await alta(empleado, clientes[1]!, `9${marca}`)).d?.codigo).toBe(`9${marca}-C2`);
    const { data } = await empleado.rpc("buscar_tubo", { p_texto: `9${marca}` });
    expect(data?.length).toBe(2);
    expect(data?.every((t) => t.propietario_nombre?.startsWith("TC "))).toBe(true);
  });
  it("dejarlo en otro cliente pide confirmar", async () => {
    const t = tubos[0]!;
    await empleado.rpc("registrar_movimiento", { p_tubo: t, p_tipo: "retiro", p_cliente: clientes[0]!, p_idempotency: randomUUID() });
    const r = await empleado.rpc("registrar_movimiento", { p_tubo: t, p_tipo: "entrega", p_cliente: clientes[1]!, p_idempotency: randomUUID() });
    expect(r.error?.message).toBe("requiere_confirmacion");
    expect(r.error?.details).toContain(`TC ${marca} A`);
  });
  it("solo el dueño cambia de quién es; nadie escribe la tabla directo", async () => {
    expect((await empleado.rpc("cambiar_propietario", { p_tubo: tubos[0]! })).error?.message).toBe("sin_permiso");
    expect((await duenio.from("tubos_de_clientes").delete().eq("tubo_id", tubos[0]!)).error).not.toBeNull();
    expect((await empleado.from("tubos_de_clientes").select("tubo_id")).data ?? []).toEqual([]);
    expect((await clienteAnonimo().rpc("alta_tubo_cliente", { p_cliente: clientes[0]!, p_gas: IDS.gasOxigeno })).error).not.toBeNull();
    expect((await duenio.rpc("cambiar_propietario", { p_tubo: tubos[0]! })).error).toBeNull();
    expect((await admin.from("tubos_de_clientes").select("tubo_id").eq("tubo_id", tubos[0]!)).data).toEqual([]);
  });
});
