import { describe, expect, it } from "vitest";
import { esFiltro, FILTROS } from "@/app/(app)/tubos/filtros";
import { codigoParaAlta, errorDeCapacidad, esquemaDatosTanda, numeroDeCapacidad, textoCapacidad, unidadDeGas } from "@/lib/esquemas-tubo";
import { generarPdfEtiquetas } from "@/lib/etiqueta-pdf";

describe("alta de tubos en tanda (18/12)", () => {
  it("solo números: es el número grabado y la etiqueta lleva WP", () => {
    expect(codigoParaAlta(" 1908 048 ")).toEqual({ codigo: "1908048WP", numero: "1908048" });
  });
  it("con letras: el código tal cual, y el número si es número + WP (con o sin P)", () => {
    expect(codigoParaAlta("1908048wp")).toEqual({ codigo: "1908048WP", numero: "1908048" });
    expect(codigoParaAlta("P1130291WP")).toEqual({ codigo: "P1130291WP", numero: "1130291" });
    expect(codigoParaAlta("AB-123")).toEqual({ codigo: "AB-123", numero: null });
  });
  it("rechaza lo que no puede ser una etiqueta", () => {
    for (const t of ["", "12", "ab,cd", "1234;drop", "x".repeat(41), "1".repeat(21)]) expect(codigoParaAlta(t), t).toBeNull();
  });
  it("unidad de la capacidad según el gas", () => {
    expect(unidadDeGas("CO₂")).toBe("kg");
    expect(unidadDeGas("Acetileno")).toBe("kg");
    expect(unidadDeGas("Oxígeno")).toBe("m³");
    expect(unidadDeGas(undefined)).toBe("m³");
  });
  it("datos de la tanda: piden el gas", () => {
    const base = { gasId: "00000000-0000-4000-a000-000000000005", material: "", anio: "", phUltima: "", estado: "galpon_lleno" as const };
    expect(esquemaDatosTanda.safeParse(base).success).toBe(true);
    expect(esquemaDatosTanda.safeParse({ ...base, gasId: "" }).success).toBe(false);
    expect(esquemaDatosTanda.safeParse({ ...base, phUltima: "2999-01-01" }).success).toBe(false);
  });
  it("la capacidad se contesta en cada tubo: un número o \"No sé\" (Rubén, 23/12)", () => {
    expect(errorDeCapacidad("", false, "m³")).toMatch(/cuántos m³/);
    expect(errorDeCapacidad(" ", false, "kg")).toMatch(/cuántos kg/);
    expect(errorDeCapacidad("", true, "m³")).toBeUndefined();
    expect(errorDeCapacidad("7,5", false, "m³")).toBeUndefined();
    expect(errorDeCapacidad("6 m3", false, "m³")).toMatch(/solo el número/);
    expect(textoCapacidad("7.5", "m³")).toBe("7,5 m³");
    expect(textoCapacidad("", "kg")).toBeUndefined();
    expect(numeroDeCapacidad("7,5 m³")).toBe("7,5");
    expect(numeroDeCapacidad(null)).toBe("");
  });
  it("varias etiquetas en un solo PDF, una por página", async () => {
    const { PDFDocument } = await import("pdf-lib");
    const pdf = await generarPdfEtiquetas([
      { codigo: "1908048WP", gas: "Oxígeno", capacidad: "6 m³", negocio: "Welding Pilar" },
      { codigo: "1908049WP", gas: "Oxígeno", capacidad: "6 m³", negocio: "Welding Pilar" },
    ]);
    expect((await PDFDocument.load(pdf)).getPageCount()).toBe(2);
  });
});

describe("filtros de Tubos por dirección", () => {
  it("los ids de los recuadros de Hoy existen; uno inventado no", () => {
    for (const f of ["cliente", "galpon_lleno", "galpon_vacio", "fuera", "camion", "ph", "todos"]) expect(esFiltro(f), f).toBe(true);
    expect(esFiltro("cualquiera")).toBe(false);
    expect(FILTROS.map((f) => f.valor)).toContain("camion");
  });
});
