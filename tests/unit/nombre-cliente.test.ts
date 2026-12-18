import { describe, expect, it } from "vitest";
import { nombreParaMostrar } from "@/lib/nombre-cliente";

describe("nombreParaMostrar", () => {
  it("pasa a formato título los nombres en mayúsculas", () => {
    expect(nombreParaMostrar("TALLER DE LA ESQUINA")).toBe("Taller de la Esquina");
    expect(nombreParaMostrar("DEL VALLE Y CIA")).toBe("Del Valle y Cia");
  });
  it("deja siglas y abreviaturas con punto", () => {
    expect(nombreParaMostrar("AGRO LA MERCED S.R.L.")).toBe("Agro la Merced S.R.L.");
    expect(nombreParaMostrar("METALURGICA PILAR SRL")).toBe("Metalurgica Pilar SRL");
  });
  it("no toca nombres que ya tienen minúsculas", () => {
    expect(nombreParaMostrar("Juan Pérez")).toBe("Juan Pérez");
    expect(nombreParaMostrar("ACME de Pilar")).toBe("ACME de Pilar");
  });
});
