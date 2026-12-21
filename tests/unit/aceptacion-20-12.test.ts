import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { agruparLista, type FilaCliente } from "@/app/(app)/clientes/lista";
import { esquemaNegocio, esquemaUmbrales } from "@/lib/esquemas-config";
import { generarPdfRemito, type DatosRemito } from "@/lib/remito-pdf";
import { haceDias, textoEstadoTanda } from "@/lib/tandas";

/** Arreglos del test de aceptación del 20/12/2026 (A-02 a A-07). */

const cli = (p: Partial<FilaCliente>): FilaCliente => ({
  id: p.nombre ?? "x",
  nombre: "X",
  direccion: null,
  tubos: 0,
  pagaAlquiler: false,
  cuit: null,
  razonSocial: null,
  saldo: 0,
  faltaTelefono: false,
  faltaUbicacion: false,
  ultimoMovimiento: null,
  ...p,
});

describe("tandas (A-04, A-06)", () => {
  it("hoy en vez de 'hace 0 días'", () => {
    expect(haceDias(0)).toBe("hoy");
    expect(haceDias(1)).toBe("hace 1 día");
    expect(haceDias(12)).toBe("hace 12 días");
  });
  it("el estado dice adónde fue", () => {
    expect(textoEstadoTanda("afuera", "recarga")).toBe("En recarga");
    expect(textoEstadoTanda("afuera", "prueba")).toBe("En prueba hidráulica");
    expect(textoEstadoTanda("armando", "prueba")).toBe("Armando, por salir");
  });
});

describe("clientes que deben, de un vistazo (A-03)", () => {
  it("con 'Deben plata', ordenados por lo que deben", () => {
    const g = agruparLista([cli({ nombre: "Ana", saldo: 100 }), cli({ nombre: "Beto", saldo: 900 }), cli({ nombre: "Caro", saldo: 300 })], "deben");
    expect(g).toHaveLength(1);
    expect(g[0]!.filas.map((c) => c.nombre)).toEqual(["Beto", "Caro", "Ana"]);
  });
  it("con los demás filtros, por letra", () => {
    const g = agruparLista([cli({ nombre: "Beto" }), cli({ nombre: "Ana" })], "todos");
    expect(g.map((x) => x.letra)).toEqual(["A", "B"]);
  });
});

describe("configuración (A-02, A-07)", () => {
  it("días de vencimiento de facturas: de 0 a 365", () => {
    const ok = { avisoPh: "30", entregaPh: "7", parado: "60", sinMovimiento: "90", bloquearPh: true };
    expect(esquemaUmbrales.safeParse({ ...ok, venceFactura: "30" }).success).toBe(true);
    expect(esquemaUmbrales.safeParse({ ...ok, venceFactura: "0" }).success).toBe(true);
    expect(esquemaUmbrales.safeParse({ ...ok, venceFactura: "400" }).success).toBe(false);
  });
  it("dirección y CUIT del negocio son opcionales; el CUIT se revisa", () => {
    const base = { nombre: "Welding Pilar", telefono: "" };
    expect(esquemaNegocio.safeParse({ ...base, direccion: "", cuit: "" }).success).toBe(true);
    expect(esquemaNegocio.safeParse({ ...base, direccion: "Ruta 8 km 52", cuit: "30-71234567-8" }).success).toBe(true);
    expect(esquemaNegocio.safeParse({ ...base, direccion: "", cuit: "30712345678" }).success).toBe(true);
    expect(esquemaNegocio.safeParse({ ...base, direccion: "", cuit: "123" }).success).toBe(false);
  });
});

describe("remito con dirección y CUIT del negocio (A-07)", () => {
  const logo = new Uint8Array(readFileSync("public/marca/logo-welding-pilar-fondo-claro.png"));
  const datos: DatosRemito = {
    id: "r1",
    numero: 1,
    token: "x".repeat(32),
    fecha: "2026-12-20T12:00:00Z",
    pdf_path: null,
    visita_id: "v1",
    firmante: null,
    firma_path: null,
    lat: null,
    lng: null,
    cliente: { id: "c1", nombre: "Cliente", razon_social: null, cuit: null, direccion: null, telefono_e164: null },
    negocio: { nombre: "Welding Pilar", telefono: null, direccion: "Ruta 8 km 52, Pilar", cuit: "30-71234567-8" },
    items: [{ codigo: "P1WP", gas: "Oxígeno", capacidad: "6 m³", accion: "entregado" }],
  };
  it("con los datos cargados y sin ellos, se genera", async () => {
    expect((await generarPdfRemito(datos, logo, null)).length).toBeGreaterThan(1000);
    const sin = { ...datos, negocio: { nombre: "Welding Pilar", telefono: null } };
    expect((await generarPdfRemito(sin, logo, null)).length).toBeGreaterThan(1000);
  });
});
