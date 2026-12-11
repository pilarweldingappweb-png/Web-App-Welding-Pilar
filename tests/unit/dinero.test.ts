import { describe, expect, it } from "vitest";
import { formatearDinero } from "@/lib/dinero";

describe("formatearDinero", () => {
  it("formatea sin decimales con punto de miles", () => {
    expect(formatearDinero(43000)).toBe("$43.000");
    expect(formatearDinero(22680)).toBe("$22.680");
    expect(formatearDinero(139160)).toBe("$139.160");
  });

  it("muestra decimales solo si existen", () => {
    expect(formatearDinero(43000.5)).toBe("$43.000,50");
  });

  it("formatea cero y negativos", () => {
    expect(formatearDinero(0)).toBe("$0");
    expect(formatearDinero(-20000)).toBe("-$20.000");
  });
});
