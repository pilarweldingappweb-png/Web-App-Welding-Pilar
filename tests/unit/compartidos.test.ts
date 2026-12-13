import { describe, expect, it } from "vitest";
import { esTipoAceptado } from "@/lib/compartidos";

describe("compartir hacia la app (6.16)", () => {
  it("acepta PDF e imágenes", () => {
    expect(esTipoAceptado("application/pdf", "f.pdf")).toBe(true);
    expect(esTipoAceptado("image/jpeg", "foto.jpg")).toBe(true);
    expect(esTipoAceptado("image/png", "")).toBe(true);
  });
  it("un PDF sin tipo se reconoce por la extensión", () => {
    expect(esTipoAceptado("", "Factura 0001-00000501.PDF")).toBe(true);
    expect(esTipoAceptado("", "notas.txt")).toBe(false);
  });
  it("rechaza otros archivos", () => {
    expect(esTipoAceptado("text/plain", "f.pdf")).toBe(false);
    expect(esTipoAceptado("application/zip", "f.zip")).toBe(false);
  });
});
