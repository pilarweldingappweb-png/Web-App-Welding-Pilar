import { describe, expect, it } from "vitest";
import { normalizarCodigo, numeroGrabadoDeCodigo, esSoloNumeros } from "@/lib/codigo";
import { accionesPosibles } from "@/lib/estados";
import { distanciaMetros, sugerirClientes } from "@/lib/geo";
import { normalizarTelefono, numeroWhatsApp, telefonoParaMostrar } from "@/lib/telefono";
import { linkWhatsApp, numeroRemito, textoRecordatorio, textoRemito, textoTuboParado } from "@/lib/whatsapp";

describe("código del tubo (§1)", () => {
  it("normaliza y saca el número grabado si cumple el patrón", () => {
    expect(normalizarCodigo(" p1130291wp ")).toBe("P1130291WP");
    expect(numeroGrabadoDeCodigo("P1130291WP")).toBe("1130291");
    expect(numeroGrabadoDeCodigo("1383626WP")).toBe("1383626");
    expect(numeroGrabadoDeCodigo("ABC123")).toBeNull();
    expect(esSoloNumeros("1130291")).toBe(true);
    expect(esSoloNumeros("P1130291WP")).toBe(false);
  });
});

describe("teléfono (§3, prueba 3.14)", () => {
  it("11 5303-8409 → +5491153038409 y el link usa 5491153038409", () => {
    const e164 = normalizarTelefono("11 5303-8409");
    expect(e164).toBe("+5491153038409");
    expect(numeroWhatsApp(e164 ?? "")).toBe("5491153038409");
  });
  it("acepta formatos con 0, 15 y +54 9", () => {
    expect(normalizarTelefono("011 15 5303-8409")).toBe("+5491153038409");
    expect(normalizarTelefono("+54 9 11 5303 8409")).toBe("+5491153038409");
    expect(normalizarTelefono("0230 15 442-1234")).toBe("+542304421234".replace("+54", "+549"));
  });
  it("rechaza lo que no es un teléfono", () => {
    expect(normalizarTelefono("123")).toBeNull();
    expect(normalizarTelefono("")).toBeNull();
  });
  it("se muestra lindo", () => {
    expect(telefonoParaMostrar("+5491153038409")).toBe("11 5303-8409");
  });
});

describe("WhatsApp (§8.8)", () => {
  it("arma el link del remito", () => {
    const texto = textoRemito({ cliente: "GLO Industrial", numero: 318, url: "https://x.ar/r/abc", negocio: "Welding Pilar" });
    expect(texto).toBe("Hola GLO Industrial, te dejo el remito N° 000318 de hoy: https://x.ar/r/abc. ¡Gracias! — Welding Pilar");
    expect(linkWhatsApp("+5491153038409", texto)).toBe(`https://wa.me/5491153038409?text=${encodeURIComponent(texto)}`);
    expect(numeroRemito(7)).toBe("000007");
  });
  it("recordatorio de pago y tubo parado", () => {
    const f1 = { numero: "0001-00000001", fecha: "2026-11-01", saldo: 50000, vencimiento: "2026-11-10" };
    expect(textoRecordatorio({ cliente: "GLO", facturas: [f1], hoy: "2026-12-21" })).toBe(
      "Hola GLO, ¿cómo va? Te recuerdo que tenés pendiente la factura N° 0001-00000001 del 01/11/2026 por $50.000, vencida el 10/11/2026. Cualquier cosa avisame. ¡Gracias!",
    );
    // Rubén, 21/12: si todavía no venció, "vence el" (no "vencida"); con varias, todas y el total.
    const f2 = { numero: "0001-00000002", fecha: "2026-12-10", saldo: 108775.98, vencimiento: "2027-01-09" };
    expect(textoRecordatorio({ cliente: "GLO", facturas: [f2], hoy: "2026-12-21" })).toContain("por $108.775,98, vence el 09/01/2027.");
    expect(textoRecordatorio({ cliente: "GLO", facturas: [f2, f1], hoy: "2026-12-21" })).toBe(
      "Hola GLO, ¿cómo va? Te recuerdo que tenés pendientes 2 facturas:\n" +
        "• N° 0001-00000001 del 01/11/2026: $50.000 (vencida el 10/11/2026)\n" +
        "• N° 0001-00000002 del 10/12/2026: $108.775,98 (vence el 09/01/2027)\n" +
        "\n*Total: $158.775,98*\n\n" +
        "Cualquier cosa avisame. ¡Gracias!",
    );
    // Saldo cargado a mano como factura: sin "N°".
    const saldo = { numero: "SALDO ANTERIOR", fecha: "2026-11-30", saldo: 417000, vencimiento: "2026-11-30" };
    expect(textoRecordatorio({ cliente: "GLO", facturas: [saldo], hoy: "2026-12-21" })).toContain("tenés pendiente saldo anterior del 30/11/2026 por $417.000, vencida el 30/11/2026.");
    expect(textoRecordatorio({ cliente: "GLO", facturas: [saldo, f2], hoy: "2026-12-21" })).toContain("• Saldo anterior del 30/11/2026: $417.000 (vencida el 30/11/2026)\n• N° 0001-00000002");
    expect(textoTuboParado({ cliente: "GLO", codigo: "P1", dias: 70, pagaAlquiler: false })).toBe(
      "Hola GLO, el tubo P1 lleva 70 días con ustedes. ¿Lo pasamos a buscar o lo cambiamos por uno lleno?",
    );
    expect(textoTuboParado({ cliente: "Taller", codigo: "P1", dias: 40, pagaAlquiler: true })).toContain(
      "con ustedes. Cada 30 días se cobra un mes de alquiler. ¿Lo pasamos",
    );
  });
});

describe("cercanía (§8.5)", () => {
  const base = { lat: -34.4521, lng: -58.9013 };
  it("haversine aproximado", () => {
    expect(distanciaMetros(base, { lat: -34.4521, lng: -58.9013 })).toBe(0);
    expect(Math.round(distanciaMetros(base, { lat: -34.4530, lng: -58.9013 }))).toBe(100);
  });
  it("sugiere hasta 2 clientes dentro de 150 m, el más cercano primero", () => {
    const clientes = [
      { id: "lejos", lat: -34.47, lng: -58.93 },
      { id: "cerca2", lat: -34.4532, lng: -58.9013 },
      { id: "cerca1", lat: -34.4522, lng: -58.9013 },
      { id: "sin", lat: null, lng: null },
      { id: "cerca3", lat: -34.4533, lng: -58.9013 },
    ];
    expect(sugerirClientes(base, clientes).map((c) => c.id)).toEqual(["cerca1", "cerca2"]);
    expect(sugerirClientes({ lat: -34.6, lng: -58.4 }, clientes)).toEqual([]);
  });
});

describe("acciones según estado (§8.1, §9.5)", () => {
  it("la más probable primero y el empleado limitado", () => {
    expect(accionesPosibles("galpon_lleno", true)[0]).toBe("entrega");
    expect(accionesPosibles("cliente", true)[0]).toBe("retiro");
    expect(accionesPosibles("galpon_vacio", true)[0]).toBe("envio_recarga");
    expect(accionesPosibles("galpon_vacio", false)).toEqual(["entrega"]);
    expect(accionesPosibles("recarga", false)).toEqual([]);
  });
});

import { crearConfirmador, enfocar } from "@/lib/escaneo";

describe("escaneo (§10, QA 14/12)", () => {
  it("una etiqueta nuestra (P…WP) alcanza con una lectura", () => {
    const c = crearConfirmador();
    expect(c("P1110087WP")).toBe("P1110087WP");
    expect(c("p1131003wp")).toBe("p1131003wp");
  });
  it("las etiquetas reales sin P (1383626WP) también alcanzan con una lectura (15/12)", () => {
    const c = crearConfirmador();
    expect(c("1383626WP")).toBe("1383626WP");
    expect(c("1908048WP")).toBe("1908048WP");
  });
  it("enfocar marca más el borde entre una barra negra y el blanco", () => {
    if (typeof globalThis.ImageData === "undefined") {
      class ImageDataNode {
        constructor(
          public data: Uint8ClampedArray,
          public width: number,
          public height: number,
        ) {}
      }
      Object.assign(globalThis, { ImageData: ImageDataNode });
    }
    // Una fila de 4 píxeles: gris oscuro, gris oscuro, gris claro, gris claro.
    const grises = [60, 60, 200, 200];
    const data = new Uint8ClampedArray(grises.flatMap((g) => [g, g, g, 255]));
    const r = enfocar(new ImageData(data, 4, 1));
    expect(r.data[4]).toBeLessThan(60);
    expect(r.data[8]).toBeGreaterThan(200);
    expect(r.data[0]).toBe(60);
  });
  it("cualquier otra cosa tiene que repetirse dos veces seguidas", () => {
    const c = crearConfirmador();
    expect(c("P1")).toBeNull();
    expect(c("P2")).toBeNull();
    expect(c("P2")).toBe("P2");
    expect(c("P2")).toBeNull();
    expect(c(null)).toBeNull();
    expect(c("P2")).toBeNull();
  });
});

import { leerMes, mesPorDefecto, nombreMes, sumarMeses } from "@/lib/cobro";

describe("cobro del mes: selector (§8.9)", () => {
  it("del 1 al 5 muestra el mes anterior; después, el actual", () => {
    expect(mesPorDefecto("2027-01-05")).toEqual({ anio: 2026, mes: 12 });
    expect(mesPorDefecto("2026-12-06")).toEqual({ anio: 2026, mes: 12 });
  });
  it("navega y lee meses", () => {
    expect(sumarMeses({ anio: 2026, mes: 12 }, 1)).toEqual({ anio: 2027, mes: 1 });
    expect(leerMes("2026-13")).toBeNull();
    expect(nombreMes({ anio: 2026, mes: 12 })).toBe("Diciembre 2026");
  });
});

import { esquemaFactura, esquemaPago, leerMonto } from "@/lib/esquemas-cuenta";

describe("cuenta corriente: formularios (§9.12, §9.13)", () => {
  it("lee montos como los escribe él", () => {
    expect(leerMonto("50.000")).toBe(50000);
    expect(leerMonto("$ 1.250,50")).toBe(1250.5);
    expect(leerMonto("0")).toBeNull();
    expect(leerMonto("abc")).toBeNull();
  });
  it("6.3 · sin monto o sin fecha no deja guardar", () => {
    const r = esquemaFactura.safeParse({ numero: "A-1", fecha: "", vencimiento: "", importe: "", periodo: "", notas: "" });
    expect(r.success).toBe(false);
    const campos = r.success ? [] : r.error.issues.map((i) => i.path[0]);
    expect(campos).toEqual(expect.arrayContaining(["fecha", "importe"]));
  });
  it("el cheque pide fecha de cobro", () => {
    const r = esquemaPago.safeParse({ importe: "10.000", medio: "cheque", fecha: "2026-12-12", chequeCobro: "", facturaId: "", notas: "" });
    expect(r.success).toBe(false);
  });
  it("frena un importe con ceros de más (QA 18/12, F-05)", () => {
    const pago = (importe: string) => esquemaPago.safeParse({ importe, medio: "efectivo", fecha: "2026-12-12", chequeCobro: "", facturaId: "", notas: "" });
    expect(pago("99.999.999.999").success).toBe(false);
    expect(pago("1.000.000.000").success).toBe(false);
    expect(pago("100.000.000").success).toBe(true);
  });
});

describe("nota opcional en factura y pago (QA 18/12, F-09)", () => {
  it("acepta vacía o hasta 300 letras", () => {
    const pago = (notas: string) => esquemaPago.safeParse({ importe: "1.000", medio: "efectivo", fecha: "2026-12-12", chequeCobro: "", facturaId: "", notas });
    expect(pago("").success).toBe(true);
    expect(pago("Pagó el hijo").success).toBe(true);
    expect(pago("x".repeat(301)).success).toBe(false);
  });
});
