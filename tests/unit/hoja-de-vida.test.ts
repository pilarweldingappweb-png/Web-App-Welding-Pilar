import { describe, expect, it } from "vitest";
import { alquilerEstadia, estadisticasTubo, pasoRonda, sumarDias } from "@/lib/hoja-de-vida";

describe("hoja de vida (§9.10)", () => {
  it("meses cumplidos y próximo vencimiento", () => {
    expect(alquilerEstadia("2026-11-01", "2026-12-11")).toEqual({ dias: 40, meses: 1, proximo: "2026-12-31" });
    expect(alquilerEstadia("2026-12-01", "2026-12-11")).toEqual({ dias: 10, meses: 0, proximo: "2026-12-31" });
  });

  it("vueltas del año y promedio de días por cliente (4.5)", () => {
    const r = estadisticasTubo(
      [
        { tipo: "entrega", fecha: "2025-12-20" },
        { tipo: "entrega", fecha: "2026-02-01" },
        { tipo: "retiro", fecha: "2026-03-03" },
        { tipo: "entrega", fecha: "2026-11-01" },
      ],
      [
        { desde: "2025-12-20", hasta: "2026-01-10" },
        { desde: "2026-02-01", hasta: "2026-03-03" },
        { desde: "2026-11-01", hasta: null },
      ],
      "2026-12-11",
    );
    expect(r).toEqual({ vueltas: 2, promedioDias: 35 });
  });

  it("ronda y fechas", () => {
    expect(pasoRonda("cliente")).toBe("cliente");
    expect(pasoRonda("camion", false)).toBe("vuelve");
    expect(pasoRonda("baja")).toBeNull();
    expect(sumarDias("2026-12-31", 1)).toBe("2027-01-01");
  });
});
