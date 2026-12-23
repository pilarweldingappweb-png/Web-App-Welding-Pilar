import { describe, expect, it } from "vitest";
import { esFiltro } from "@/app/(app)/tubos/filtros";
import { esRutaSoloDuenio } from "@/lib/acceso";
import { esquemaTuboCliente } from "@/lib/esquemas-tubo";

const base = {
  clienteId: "00000000-0000-4000-b000-000000000001",
  numero: "",
  gasId: "00000000-0000-4000-a000-000000000005",
  capacidad: "",
  phUltima: "",
  estado: "cliente" as const,
};

describe("tubo de un cliente (23/12)", () => {
  it("el número es opcional y puede tener letras", () => {
    expect(esquemaTuboCliente.safeParse(base).success).toBe(true);
    expect(esquemaTuboCliente.parse({ ...base, numero: " pt 20018ak " }).numero).toBe("PT20018AK");
  });
  it("pide cliente y gas, y rechaza números raros", () => {
    expect(esquemaTuboCliente.safeParse({ ...base, clienteId: "" }).success).toBe(false);
    expect(esquemaTuboCliente.safeParse({ ...base, gasId: "" }).success).toBe(false);
    expect(esquemaTuboCliente.safeParse({ ...base, numero: "12,34" }).success).toBe(false);
    expect(esquemaTuboCliente.safeParse({ ...base, numero: "1".repeat(21) }).success).toBe(false);
  });
  it("el empleado entra a cargarlo, pero no a la lista de tubos ni al alta de los nuestros", () => {
    expect(esRutaSoloDuenio("/tubos/de-cliente")).toBe(false);
    expect(esRutaSoloDuenio("/tubos")).toBe(true);
    expect(esRutaSoloDuenio("/tubos/nuevo")).toBe(true);
  });
  it("hay un filtro para verlos", () => expect(esFiltro("ajenos")).toBe(true));
});
