import { describe, expect, it } from "vitest";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { datosDeFacturaArca, leerFacturaPdf, montoArca, soloNumeros } from "@/lib/factura-arca";
import type { PdfJs } from "@/lib/pdf-texto";
import { conDigito, facturaArca, pdfEscaneado, pdfLista } from "../archivos-importar";

const lector = pdfjs as unknown as PdfJs;

describe("facturas de ARCA: datos para cargarlas solas (Rubén, 21/12)", () => {
  const cuit = conDigito("3071234567");

  it("saca número, fechas, período, CUIT, nombre del cliente e importe total", async () => {
    const f = await leerFacturaPdf(lector, await facturaArca({ tipoDoc: "CUIT", doc: cuit, nombre: "METALÚRGICA DEL SUR S.R.L.", iva: "IVA Responsable Inscripto", domicilio: "Ruta 8 - Pilar, Buenos Aires" }, 1234));
    expect(f).toEqual({
      tipo: "FACTURA",
      letra: "A",
      numero: "00003-00001234",
      fecha: "2026-12-10",
      vencimiento: "2026-12-20",
      periodo: "2026-11",
      cuit,
      nombreCliente: "METALÚRGICA DEL SUR S.R.L.",
      importe: 27442.8,
    });
  });

  it("factura B a consumidor final: sin CUIT, pero se lee igual", async () => {
    const f = await leerFacturaPdf(lector, await facturaArca({ tipoDoc: null, doc: "", nombre: "CONSUMIDOR FINAL", iva: "Consumidor Final", domicilio: "" }, 7, "B"));
    expect(f?.cuit).toBeNull();
    expect(f?.letra).toBe("B");
    expect(f?.numero).toBe("00003-00000007");
  });

  it("como sale el texto de una factura real de ARCA (renglones con celdas)", () => {
    const texto = [
      "ORIGINAL",
      "EMPRESA EJEMPLO S.A.S.   A   FACTURA",
      "COD. 01",
      "Punto de Venta: 00001   Comp. Nro: 00006110",
      "Razón Social: EMPRESA EJEMPLO S.A.S.   Fecha de Emisión: 21/12/2026",
      `Domicilio Comercial: Calle 1 - Pilar,   CUIT: ${conDigito("3071111111")}`,
      `Buenos Aires   Ingresos Brutos: ${conDigito("3071111111")}`,
      "Condición frente al IVA: IVA Responsable Inscripto   Fecha de Inicio de Actividades: 01/11/2019",
      `CUIT:   ${cuit}   Apellido y Nombre / Razón Social: TALLER EJEMPLO S R L`,
      "Condición frente al IVA:   IVA Responsable Inscripto   Domicilio Comercial: Belgrano 6 - Pilar, Buenos Aires",
      "Condición de venta:   Contado",
      "Mix20   10,00   m3   21010,00   0,00   210100,00   21%   254221,00",
      "Importe Neto Gravado: $   216540,00",
      "IVA 21%: $   45473,40",
      "Importe Total: $   1.262.013,40",
    ].join("\n");
    expect(datosDeFacturaArca(texto)).toMatchObject({ numero: "00001-00006110", fecha: "2026-12-21", cuit, nombreCliente: "TALLER EJEMPLO S R L", importe: 1262013.4, vencimiento: null, periodo: null, letra: "A" });
  });

  it("lo que no es una factura de ARCA da null", async () => {
    expect(await leerFacturaPdf(lector, await pdfEscaneado())).toBeNull();
    expect(await leerFacturaPdf(lector, await pdfLista([["Taller Norte", "30-71234567-1", "11 5303-8409", "Ruta 26 km 3"]]))).toBeNull();
    expect(datosDeFacturaArca("Apellido y Nombre / Razón Social: X\nsin número ni total")).toBeNull();
  });

  it("montos y CUIT", () => {
    expect(montoArca("262013,40")).toBe(262013.4);
    expect(montoArca("1.000,05")).toBe(1000.05);
    expect(montoArca("abc")).toBeNull();
    expect(soloNumeros("20-23927405-7")).toBe("20239274057");
    expect(soloNumeros(null)).toBe("");
  });
});
