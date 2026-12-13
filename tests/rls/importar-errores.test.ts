import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { clienteAdmin, clienteAnonimo, clienteComo, type Cliente } from "./ayuda";

/**
 * Revisión de entrega · Tarea 1 (errores_app) y Tarea 5 (importar_clientes), contra la base.
 */

let duenio: Cliente;
let empleado: Cliente;
const admin = clienteAdmin();
const marca = `Importa ${Date.now()}`;

beforeAll(async () => {
  [duenio, empleado] = await Promise.all([clienteComo("duenio"), clienteComo("empleado")]);
});

afterAll(async () => {
  const { data } = await admin.from("clientes").select("id").ilike("nombre", `%${marca}%`);
  const ids = (data ?? []).map((c) => c.id);
  if (ids.length) {
    await admin.from("clientes_alquiler_hist").delete().in("cliente_id", ids);
    await admin.from("clientes").delete().in("id", ids);
  }
  await admin.from("errores_app").delete().like("mensaje", `%${marca}%`);
});

describe("errores_app (Tarea 1)", () => {
  it("cualquier usuario logueado guarda su error; lo lee solo el dueño", async () => {
    const { error: e1 } = await empleado.from("errores_app").insert({ ruta: "/mapa · prueba", mensaje: `Error de prueba ${marca}` });
    expect(e1).toBeNull();
    const { error: e2 } = await duenio.from("errores_app").insert({ ruta: "/ · prueba", mensaje: `Otro ${marca}`, stack: "a\nb", user_agent: "vitest" });
    expect(e2).toBeNull();

    const { data: delEmpleado } = await empleado.from("errores_app").select("id").like("mensaje", `%${marca}%`);
    expect(delEmpleado).toEqual([]);
    const { data: delDuenio } = await duenio.from("errores_app").select("mensaje, usuario_id").like("mensaje", `%${marca}%`);
    expect(delDuenio).toHaveLength(2);
    expect(delDuenio?.every((e) => e.usuario_id)).toBe(true);
  });

  it("no se puede guardar a nombre de otro, ni sin sesión, ni más de 4 KB; nadie lo modifica ni lo borra", async () => {
    const { data: otro } = await admin.from("profiles").select("id").neq("rol", "empleado").limit(1).single();
    const { error: ajeno } = await empleado.from("errores_app").insert({ ruta: "/", mensaje: `Ajeno ${marca}`, usuario_id: otro!.id });
    expect(ajeno).not.toBeNull();
    const { error: anonimo } = await clienteAnonimo().from("errores_app").insert({ ruta: "/", mensaje: `Anónimo ${marca}` });
    expect(anonimo).not.toBeNull();
    const { error: largo } = await empleado.from("errores_app").insert({ ruta: "/", mensaje: `${marca} ${"x".repeat(5000)}` });
    expect(largo).not.toBeNull();

    const { data: antes } = await admin.from("errores_app").select("id").like("mensaje", `%${marca}%`);
    await duenio.from("errores_app").update({ mensaje: "cambiado" }).like("mensaje", `%${marca}%`);
    await duenio.from("errores_app").delete().like("mensaje", `%${marca}%`);
    const { data: despues } = await admin.from("errores_app").select("id, mensaje").like("mensaje", `%${marca}%`);
    expect(despues).toHaveLength(antes!.length);
  });
});

describe("importar_clientes (Tarea 5, pruebas 5.14–5.16)", () => {
  const fila = (nombre: string, extra: Record<string, unknown> = {}) => ({ nombre, telefono: null, direccion: null, cuit: null, contacto: null, paga_alquiler: false, notas: null, ...extra });

  it("solo el dueño", async () => {
    const { error } = await empleado.rpc("importar_clientes", { p_filas: [fila(`Empleado ${marca}`)] });
    expect(error?.code).toBe("42501");
  });

  it("carga en una transacción, saltea los repetidos (nombre normalizado o CUIT) y es idempotente", async () => {
    const filas = [
      fila(`Herrería Ñandú ${marca} S.R.L.`, { telefono: "+5491153038409", cuit: "20-12345678-6", paga_alquiler: true, direccion: "Ruta 8" }),
      fila(`HERRERIA NANDU ${marca}`), // mismo nombre normalizado: repetido en el archivo
      fila(`Otra ${marca}`, { cuit: "20123456786" }), // mismo CUIT
      fila(`Tel raro ${marca}`, { telefono: "11 1234" }), // teléfono que no es E.164: se guarda vacío
    ];
    const { data, error } = await duenio.rpc("importar_clientes", { p_filas: filas });
    expect(error).toBeNull();
    expect(data).toEqual({ cargados: 2, existian: 2 });
    const { data: guardados } = await admin.from("clientes").select("nombre, telefono_e164, cuit, paga_alquiler, direccion").ilike("nombre", `%${marca}%`).order("nombre");
    expect(guardados).toEqual([
      { nombre: `Herrería Ñandú ${marca} S.R.L.`, telefono_e164: "+5491153038409", cuit: "20-12345678-6", paga_alquiler: true, direccion: "Ruta 8" },
      { nombre: `Tel raro ${marca}`, telefono_e164: null, cuit: null, paga_alquiler: false, direccion: null },
    ]);
    // La condición de alquiler queda en el historial, como con un cliente cargado a mano.
    const { count } = await admin.from("clientes_alquiler_hist").select("id", { count: "exact", head: true }).in("cliente_id", (await admin.from("clientes").select("id").ilike("nombre", `%${marca}%`)).data!.map((c) => c.id));
    expect(count).toBe(2);

    const { data: otraVez } = await duenio.rpc("importar_clientes", { p_filas: filas });
    expect(otraVez).toEqual({ cargados: 0, existian: 4 });
  });

  it("200 filas en menos de 10 segundos", async () => {
    const filas = Array.from({ length: 200 }, (_, i) => fila(`Masivo ${i} ${marca}`, { telefono: `+54911530${String(30000 + i)}` }));
    const t = performance.now();
    const { data, error } = await duenio.rpc("importar_clientes", { p_filas: filas });
    const ms = performance.now() - t;
    expect(error).toBeNull();
    expect(data).toEqual({ cargados: 200, existian: 0 });
    expect(ms).toBeLessThan(10_000);
  }, 20_000);
});
