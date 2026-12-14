import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { clientesDeFacturas, clientesDeTxtVentas, tablaDeLista } from "@/lib/importar-fuentes";
import { analizarTabla, coordenadasDeMaps, filasDeTabla, leerCsv, leerPrecio, normalizarCondicionIva, indexarExistentes, revisarFilas } from "@/lib/importar-clientes";
import { paginasDePdf, type PdfJs } from "@/lib/pdf-texto";
import { conDigito, facturaArca, pdfEscaneado, pdfLista, renglonVentas } from "../archivos-importar";

const lector = pdfjs as unknown as PdfJs;
const leerPdf = async (datos: Uint8Array) => (await paginasDePdf(lector, datos)).map((r, i) => ({ texto: r.map((x) => x.texto).join("\n"), renglones: r, origen: `p${i}` }));

describe("facturas de ARCA en PDF (QA 14/12)", () => {
  const cuitA = conDigito("3071234567");
  const cuitB = conDigito("2012345678");

  it("saca razón social, CUIT, domicilio, localidad e IVA del receptor, no del emisor; uno por CUIT", async () => {
    const pa = await leerPdf(await facturaArca({ tipoDoc: "CUIT", doc: cuitA, nombre: "METALÚRGICA DEL SUR S.R.L.", iva: "IVA Responsable Inscripto", domicilio: "Av. Tomás Márquez 1200 - Pilar, Buenos Aires" }, 123));
    const pb = await leerPdf(await facturaArca({ tipoDoc: "CUIT", doc: cuitB, nombre: "GÓMEZ JUAN CARLOS", iva: "Responsable Monotributo", domicilio: "Calle 9 N° 450" }, 124, "B"));
    const pc = await leerPdf(await facturaArca({ tipoDoc: null, doc: "", nombre: "CONSUMIDOR FINAL", iva: "Consumidor Final", domicilio: "" }, 125, "B"));
    const repetida = await leerPdf(await facturaArca({ tipoDoc: "CUIT", doc: cuitA, nombre: "METALÚRGICA DEL SUR S.R.L.", iva: "IVA Responsable Inscripto", domicilio: "Av. Tomás Márquez 1200 - Pilar, Buenos Aires" }, 126));
    const { clientes, sinDocumento } = clientesDeFacturas([...pa, ...pb, ...pc.map((p) => ({ ...p, origen: "c" })), ...repetida]);
    expect(sinDocumento).toBe(1);
    expect(clientes.map((c) => c.fila)).toEqual([
      { nombre: "METALÚRGICA DEL SUR S.R.L.", cuit: cuitA, condicionIva: "Responsable Inscripto", direccion: "Av. Tomás Márquez 1200", localidad: "Pilar" },
      { nombre: "GÓMEZ JUAN CARLOS", cuit: cuitB, condicionIva: "Monotributo", direccion: "Calle 9 N° 450" },
    ]);
  });

  it("con DNI: lo deja en notas y no como CUIT", async () => {
    const p = await leerPdf(await facturaArca({ tipoDoc: "DNI", doc: "28123456", nombre: "PÉREZ ANA", iva: "Consumidor Final", domicilio: "Belgrano 50 - Del Viso, Buenos Aires" }, 9, "B"));
    const { clientes } = clientesDeFacturas(p);
    expect(clientes[0]!.fila).toEqual({ nombre: "PÉREZ ANA", notas: "DNI 28123456", condicionIva: "Consumidor Final", direccion: "Belgrano 50", localidad: "Del Viso" });
  });

  it("un PDF escaneado no tiene texto", async () => {
    const p = await paginasDePdf(lector, await pdfEscaneado());
    expect(p.flat()).toHaveLength(0);
  });

  it("un PDF con una lista se lee como planilla", async () => {
    const cuit = conDigito("3070000001");
    const p = await paginasDePdf(lector, await pdfLista([["Taller Norte", `${cuit.slice(0, 2)}-${cuit.slice(2, 10)}-${cuit.slice(10)}`, "11 5303-8409", "Ruta 26 km 3"]]));
    const tabla = tablaDeLista(p.flat());
    const t = analizarTabla(tabla!);
    expect(filasDeTabla(t!)).toEqual([{ nombre: "Taller Norte", cuit: `${cuit.slice(0, 2)}-${cuit.slice(2, 10)}-${cuit.slice(10)}`, telefono: "11 5303-8409", direccion: "Ruta 26 km 3" }]);
  });

  it("lista sin encabezados: cada renglón con CUIT es un cliente", () => {
    const cuit = conDigito("3070000001");
    const tabla = tablaDeLista([
      { texto: "Clientes 2026", celdas: ["Clientes 2026"] },
      { texto: `Gomería El Turco - ${cuit} - 0230 442-1234 - taller@gmail.com`, celdas: [`Gomería El Turco - ${cuit} - 0230 442-1234 - taller@gmail.com`] },
    ]);
    expect(filasDeTabla(analizarTabla(tabla!)!)).toEqual([{ nombre: "Gomería El Turco", cuit, telefono: "0230 442-1234", email: "taller@gmail.com" }]);
  });

  it("el worker de pdf.js en /public es el mismo que el del paquete", () => {
    expect(readFileSync("public/pdfjs/pdf.worker.min.mjs").equals(readFileSync("node_modules/pdfjs-dist/build/pdf.worker.min.mjs"))).toBe(true);
  });
});

describe(".txt de ventas del Facturador Móvil (RG 3685)", () => {
  it("un cliente por documento; sin identificar no se carga", () => {
    const cuit = conDigito("3071234567");
    const txt = [
      renglonVentas("20261201", "80", cuit, "METALURGICA DEL SUR SRL", 1),
      renglonVentas("20261202", "80", cuit, "METALURGICA DEL SUR SRL", 2),
      renglonVentas("20261203", "96", "28123456", "PEREZ ANA", 3),
      renglonVentas("20261204", "99", "0", "CONSUMIDOR FINAL", 4),
    ].join("\r\n");
    const r = clientesDeTxtVentas(txt)!;
    expect(r.sinDocumento).toBe(1);
    expect(r.clientes.map((c) => c.fila)).toEqual([{ nombre: "METALURGICA DEL SUR SRL", cuit }, { nombre: "PEREZ ANA", notas: "DNI 28123456" }]);
  });
  it("un .txt cualquiera no es de ventas", () => {
    expect(clientesDeTxtVentas("hola\nchau\n")).toBeNull();
  });
});

describe("campos nuevos y columnas desconocidas", () => {
  it("precio, link de Google Maps e IVA", () => {
    expect(leerPrecio("$ 12.500,50")).toBe(12500.5);
    expect(leerPrecio("15000")).toBe(15000);
    expect(leerPrecio("15.000")).toBe(15000);
    expect(leerPrecio("abc")).toBeNull();
    expect(coordenadasDeMaps("https://www.google.com/maps/place/Pilar/@-34.4587,-58.9142,15z")).toEqual({ lat: -34.4587, lng: -58.9142 });
    expect(coordenadasDeMaps("https://maps.google.com/?q=-34.45,-58.91")).toEqual({ lat: -34.45, lng: -58.91 });
    expect(coordenadasDeMaps("https://www.google.com/maps/place/X/data=!3d-34.4!4d-58.9")).toEqual({ lat: -34.4, lng: -58.9 });
    expect(coordenadasDeMaps("https://maps.app.goo.gl/abc")).toBeNull();
    expect(normalizarCondicionIva("IVA Responsable Inscripto")).toBe("Responsable Inscripto");
    expect(normalizarCondicionIva("Responsable Monotributo")).toBe("Monotributo");
  });

  it("columnas desconocidas: a Notas con su encabezado, a un campo o ignoradas", () => {
    const t = analizarTabla(leerCsv("Razón Social;Cel.;Mail;Saldo;Vendedor\nTaller Sur;11 5303-8409;a@b.com;$ 100;Juan\n"))!;
    expect(t.desconocidas.map((d) => [d.encabezado, d.clave, d.ejemplo])).toEqual([
      ["Saldo", "saldo", "$ 100"],
      ["Vendedor", "vendedor", "Juan"],
    ]);
    expect(filasDeTabla(t)).toEqual([{ razonSocial: "Taller Sur", telefono: "11 5303-8409", email: "a@b.com", notas: "Saldo: $ 100 · Vendedor: Juan" }]);
    expect(filasDeTabla(t, { saldo: "ignorar", vendedor: "contacto" })).toEqual([{ razonSocial: "Taller Sur", telefono: "11 5303-8409", email: "a@b.com", contacto: "Juan" }]);
    const [f] = revisarFilas(filasDeTabla(t, { saldo: "ignorar", vendedor: "contacto" }), ["Renglón 2"], indexarExistentes([]));
    expect(f).toMatchObject({ nombre: "Taller Sur", razonSocial: "", contacto: "Juan", estado: "nuevo" });
  });

  it("ya existe y le faltan datos: ofrece completarlos sin pisar los que tiene", () => {
    const cuit = conDigito("3071234567");
    const existentes = indexarExistentes([
      { id: "00000000-0000-4000-8000-000000000001", nombre: "Taller Sur", cuit: null, direccion: "Ruta 8", telefono: null, email: null, localidad: null, condicionIva: null, razonSocial: null, contacto: null, conUbicacion: false },
    ]);
    const [f] = revisarFilas([{ nombre: "TALLER SUR S.A.", cuit, direccion: "Otra 1", telefono: "11 5303-8409" }], ["x"], existentes);
    expect(f!.estado).toBe("existe");
    expect(f!.faltan).toEqual(["CUIT", "teléfono"]);
    expect(f!.completar).toEqual({ id: "00000000-0000-4000-8000-000000000001", cuit: `${cuit.slice(0, 2)}-${cuit.slice(2, 10)}-${cuit.slice(10)}`, telefono: "+5491153038409" });
  });
});
