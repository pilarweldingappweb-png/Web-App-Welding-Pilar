import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { PDFDocument, PDFPage } from "pdf-lib";
import { generarPdfRemito, textoPdf, type DatosRemito } from "@/lib/remito-pdf";

const logo = new Uint8Array(readFileSync("public/marca/logo-welding-pilar-fondo-claro.png"));

const datos: DatosRemito = {
  id: "r1",
  numero: 318,
  token: "x".repeat(32),
  fecha: "2026-12-10T12:42:00Z",
  pdf_path: null,
  visita_id: "v1",
  firmante: "Juan López",
  firma_path: null,
  lat: null,
  lng: null,
  cliente: { id: "c1", nombre: "Herrería López", razon_social: "López Hnos. S.R.L.", cuit: "30-70987654-3", direccion: "Belgrano 1450, Pilar", telefono_e164: null },
  negocio: { nombre: "Welding Pilar", telefono: null },
  items: [
    { codigo: "P1130291WP", gas: "Nitrógeno", capacidad: "6 m³", accion: "entregado" },
    { codigo: "P1105512WP", gas: "CO₂", capacidad: "25 kg", accion: "retirado" },
  ],
};

describe("remito en PDF (§8.7, prueba 3.8)", () => {
  it("entra en una hoja A4", async () => {
    const bytes = await generarPdfRemito(datos, logo, logo);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1);
    const { width, height } = pdf.getPage(0).getSize();
    expect(Math.round(width)).toBe(595);
    expect(Math.round(height)).toBe(842);
    expect(pdf.getTitle()).toBe("Remito 000318");
  });

  it("muchos tubos pasan a otra hoja sin romperse", async () => {
    const muchos = { ...datos, items: Array.from({ length: 40 }, (_, i) => ({ ...datos.items[0]!, codigo: `P${i}WP` })) };
    const pdf = await PDFDocument.load(await generarPdfRemito(muchos, logo, null));
    expect(pdf.getPageCount()).toBe(2);
  });

  it("sin firma lo dice en el PDF, y con firma no", async () => {
    const escrito = async (d: DatosRemito, firma: Uint8Array | null) => {
      const espia = vi.spyOn(PDFPage.prototype, "drawText");
      await generarPdfRemito(d, logo, firma);
      const textos = espia.mock.calls.map(([t]) => t);
      espia.mockRestore();
      return textos;
    };
    expect(await escrito(datos, null)).toContain("Sin firma");
    expect(await escrito({ ...datos, firma_path: "v1/1.png" }, logo)).not.toContain("Sin firma");
  });

  it("los textos entran en las fuentes del PDF", () => {
    expect(textoPdf("CO₂ · 6 m³ — Ñandú")).toBe("CO2 · 6 m³ — Ñandú");
    expect(textoPdf("emoji 🔥 fuera")).toBe("emoji  fuera");
  });
});
