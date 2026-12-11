import { describe, expect, it } from "vitest";
import { diasEntre, fechaCorta, fechaLarga, fechaRelativa, hora } from "@/lib/fechas";

// Instantes en UTC; Argentina es UTC-3 todo el año.
const jueves10 = new Date("2026-12-10T12:42:00Z"); // 09:42 en Argentina

describe("fechas en hora de Argentina", () => {
  it("formatea fecha corta, hora y fecha larga", () => {
    expect(fechaCorta(jueves10)).toBe("10/12/2026");
    expect(hora(jueves10)).toBe("09:42");
    expect(fechaLarga(jueves10)).toBe("Jueves 10 de diciembre");
  });

  it("una entrega a las 23:50 de Argentina cuenta ese día", () => {
    const tarde = new Date("2026-12-11T02:50:00Z"); // 10/12 23:50 en Argentina
    expect(fechaCorta(tarde)).toBe("10/12/2026");
    expect(diasEntre(tarde, new Date("2026-12-11T03:10:00Z"))).toBe(1);
  });

  it("arma la fecha relativa", () => {
    const ahora = new Date("2026-12-10T18:00:00Z");
    expect(fechaRelativa(jueves10, ahora)).toBe("Hoy 09:42");
    expect(fechaRelativa(new Date("2026-12-09T21:10:00Z"), ahora)).toBe("Ayer 18:10");
    expect(fechaRelativa(new Date("2026-12-07T15:00:00Z"), ahora)).toBe("hace 3 días");
    expect(fechaRelativa(new Date("2026-11-20T15:00:00Z"), ahora)).toBe("20/11/2026");
  });
});
