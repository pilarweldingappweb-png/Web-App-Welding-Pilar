import { describe, expect, it } from "vitest";
import { fechaAr } from "@/lib/fechas";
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

import { textoSaludoCliente } from "@/lib/whatsapp";

describe("WhatsApp desde la ficha del cliente (QA)", () => {
  it("abre el chat con saludo y los tubos que tiene", () => {
    expect(textoSaludoCliente({ cliente: "GLO", negocio: "Welding Pilar", tubos: ["P1120455WP"] })).toBe(
      "Hola GLO, ¿cómo va? Te escribo de Welding Pilar. Tenés 1 tubo nuestro: P1120455WP.",
    );
    expect(textoSaludoCliente({ cliente: "GLO", negocio: null, tubos: [] })).toBe("Hola GLO, ¿cómo va?");
    const muchos = textoSaludoCliente({ cliente: "X", negocio: "W", tubos: Array.from({ length: 8 }, (_, i) => `T${i}`) });
    expect(muchos).toBe("Hola X, ¿cómo va? Te escribo de W. Tenés 8 tubos nuestros.");
  });
});

describe("fechaAr (QA 14/12)", () => {
  it("da el día en Argentina, no en UTC", () => {
    expect(fechaAr("2026-12-14T01:23:43+00:00")).toBe("2026-12-13");
    expect(fechaAr("2026-12-14T03:00:00+00:00")).toBe("2026-12-14");
  });
});
