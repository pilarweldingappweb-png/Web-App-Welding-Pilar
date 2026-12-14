import { afterAll, describe, expect, it } from "vitest";
import { clienteAdmin, clienteComo } from "./ayuda";

/** QA 14/12: el empleado carga un cliente rápido desde la entrega (solo nombre y teléfono). */
const admin = clienteAdmin();
const marca = `Rápido RLS ${Date.now()}`;

afterAll(async () => {
  const { data } = await admin.from("clientes").select("id").like("nombre", `${marca}%`);
  const ids = (data ?? []).map((c) => c.id);
  if (ids.length) {
    await admin.from("clientes_alquiler_hist").delete().in("cliente_id", ids);
    await admin.from("clientes").delete().in("id", ids);
  }
});

describe("cliente rápido (QA 14/12)", () => {
  it("el empleado lo carga por la función, pero no puede escribir la tabla", async () => {
    const empleado = await clienteComo("empleado");
    const { data: id, error } = await empleado.rpc("crear_cliente_rapido", { p_nombre: `${marca} A`, p_telefono: "+5491153038409" });
    expect(error).toBeNull();
    const { data } = await admin.from("clientes").select("nombre, telefono_e164, lat").eq("id", id!).single();
    expect(data).toEqual({ nombre: `${marca} A`, telefono_e164: "+5491153038409", lat: null });
    const directo = await empleado.from("clientes").insert({ nombre: `${marca} B` }).select("id");
    expect(directo.data ?? []).toEqual([]);
  });

  it("pide nombre y un teléfono válido", async () => {
    const empleado = await clienteComo("empleado");
    expect((await empleado.rpc("crear_cliente_rapido", { p_nombre: " " })).error?.message).toBe("falta_nombre");
    expect((await empleado.rpc("crear_cliente_rapido", { p_nombre: `${marca} C`, p_telefono: "1234" })).error?.message).toBe("telefono_invalido");
  });
});
