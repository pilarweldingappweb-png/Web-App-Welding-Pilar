import { describe, expect, it } from "vitest";
import {
  agruparPorLetra,
  coincide,
  cumpleFiltro,
  letraDe,
  textoFaltan,
  usadosPrimero,
  type FilaCliente,
} from "@/app/(app)/clientes/lista";

const base: FilaCliente = {
  id: "x",
  nombre: "X",
  direccion: null,
  tubos: 0,
  pagaAlquiler: false,
  cuit: null,
  razonSocial: null,
  saldo: 0,
  faltaTelefono: false,
  faltaUbicacion: false,
  ultimoMovimiento: null,
};
const cli = (p: Partial<FilaCliente>): FilaCliente => ({ ...base, ...p });

describe("buscar clientes", () => {
  const c = cli({ nombre: "Herrería López", razonSocial: "LOPEZ HNOS SRL", direccion: "Ruta 8 km 50", cuit: "30-71234567-1" });

  it("por nombre sin tildes, razón social y dirección", () => {
    expect(coincide(c, "herreria")).toBe(true);
    expect(coincide(c, "hnos")).toBe(true);
    expect(coincide(c, "ruta 8")).toBe(true);
    expect(coincide(c, "cerveceria")).toBe(false);
  });

  it("por CUIT con o sin guiones", () => {
    expect(coincide(c, "30712345")).toBe(true);
    expect(coincide(c, "30-7123")).toBe(true);
    expect(coincide(c, "99999")).toBe(false);
    // Dos números sueltos no alcanzan para buscar por CUIT.
    expect(coincide(c, "30")).toBe(false);
  });

  it("vacío muestra todos", () => {
    expect(coincide(c, "  ")).toBe(true);
  });
});

describe("filtros", () => {
  it("con tubos, paga alquiler, deben y faltan datos", () => {
    const c = cli({ tubos: 2, pagaAlquiler: true, saldo: 1000, faltaTelefono: true });
    expect(["todos", "con_tubos", "alquiler", "deben", "faltan"].every((f) => cumpleFiltro(c, f as never))).toBe(true);
    const vacio = cli({});
    expect(cumpleFiltro(vacio, "con_tubos") || cumpleFiltro(vacio, "alquiler") || cumpleFiltro(vacio, "deben") || cumpleFiltro(vacio, "faltan")).toBe(false);
  });

  it("texto de los datos que faltan", () => {
    expect(textoFaltan(cli({ faltaTelefono: true, faltaUbicacion: true }))).toBe("Falta teléfono y ubicación");
    expect(textoFaltan(cli({ faltaUbicacion: true }))).toBe("Falta ubicación");
    expect(textoFaltan(cli({}))).toBeNull();
  });
});

describe("letras", () => {
  it("sin tildes; números y signos a #", () => {
    expect(letraDe("Álvarez")).toBe("A");
    expect(letraDe("ñandú")).toBe("N");
    expect(letraDe("3M Argentina")).toBe("#");
    expect(letraDe("  zeta")).toBe("Z");
  });

  it("agrupa en orden y deja # al final", () => {
    const g = agruparPorLetra([cli({ id: "1", nombre: "Beta" }), cli({ id: "2", nombre: "3M" }), cli({ id: "3", nombre: "álamo" }), cli({ id: "4", nombre: "Acme" })]);
    expect(g.map((x) => x.letra)).toEqual(["A", "B", "#"]);
    expect(g[0]!.filas.map((x) => x.nombre)).toEqual(["Acme", "álamo"]);
  });
});

describe("arriba los que se usan", () => {
  const hoy = new Date("2026-12-14T12:00:00Z");
  it("con tubos o movimiento en 30 días, el último atendido primero", () => {
    const filas = [
      cli({ id: "a", nombre: "A", tubos: 3 }),
      cli({ id: "b", nombre: "B", ultimoMovimiento: "2026-12-10T10:00:00Z" }),
      cli({ id: "c", nombre: "C", ultimoMovimiento: "2026-12-13T10:00:00Z", tubos: 1 }),
      cli({ id: "d", nombre: "D" }),
      cli({ id: "e", nombre: "E", ultimoMovimiento: "2026-10-01T10:00:00Z" }),
      cli({ id: "f", nombre: "F", tubos: 5 }),
    ];
    expect(usadosPrimero(filas, hoy).map((c) => c.id)).toEqual(["c", "b", "f", "a"]);
  });
});
