import { describe, expect, it } from "vitest";
import { campoDeEncabezado, decodificar, filasDesdeTabla, indexarExistentes, leerCsv, normalizarNombre, paraImportar, revisarFilas, type ClienteExistente, type Existentes } from "@/lib/importar-clientes";
import { armarDireccion } from "@/lib/direccion";
import { describirError, limpiarTexto } from "@/lib/registro-errores";

const sinExistentes = indexarExistentes([]);
const existente = (id: string, nombre: string, cuit: string | null = null): ClienteExistente => ({
  id, nombre, cuit, direccion: null, telefono: null, email: null, localidad: null, condicionIva: null, razonSocial: null, contacto: null, conUbicacion: false,
});

function revisar(csv: string, existentes: Existentes = sinExistentes) {
  const r = filasDesdeTabla(leerCsv(csv));
  if (!r) throw new Error("sin columna Nombre");
  return revisarFilas(r.filas, r.renglones.map((n) => `Renglón ${n}`), existentes);
}

describe("importar clientes desde planilla (Tarea 5, pruebas 5.14–5.16)", () => {
  it("normaliza el nombre sin tildes, mayúsculas ni S.A./S.R.L.", () => {
    expect(normalizarNombre("Metalúrgica y Tornería Hermanos Fernández S.R.L.")).toBe("metalurgica y torneria hermanos fernandez");
    expect(normalizarNombre("HERRERÍA LÓPEZ SA")).toBe("herreria lopez");
    expect(normalizarNombre("Gomería  El Turco s.a.s.")).toBe("gomeria el turco");
    expect(normalizarNombre("Salamanca")).toBe("salamanca");
  });

  it("reconoce encabezados con o sin tilde, en mayúscula o minúscula y en otro orden", () => {
    expect(campoDeEncabezado("TELÉFONO")).toBe("telefono");
    expect(campoDeEncabezado("telefono")).toBe("telefono");
    expect(campoDeEncabezado("Dirección")).toBe("direccion");
    expect(campoDeEncabezado("¿Paga alquiler? (Sí/No)")).toBe("pagaAlquiler");
    expect(campoDeEncabezado("Cualquier cosa")).toBeNull();
    const filas = revisar("cuit,NOMBRE,direccion\n30-71234567-1,Cervecería Sur,Ruta 8\n");
    expect(filas[0]).toMatchObject({ nombre: "Cervecería Sur", direccion: "Ruta 8", estado: "nuevo" });
  });

  it("CSV con ; o , y con comillas; saltea filas vacías y el renglón de ayuda de la planilla modelo", () => {
    const pc = revisar('Nombre;Teléfono;Notas\nObligatorio;Opcional;Opcional\n"López; Hijos";11 5303-8409;"dice ""hola"""\n;;\n\nGomería Norte;;\n');
    expect(pc.map((f) => f.nombre)).toEqual(["López; Hijos", "Gomería Norte"]);
    expect(pc[0]!.notas).toBe('dice "hola"');
    expect(pc[0]!.origen).toBe("Renglón 3");
    const coma = revisar("Nombre,Teléfono\r\nTaller Sur,0230 442-1234\r\n");
    expect(coma[0]!.telefono).toBe("+542304421234".replace("+54", "+549"));
  });

  it("lee CSV en UTF-8 y en Latin-1 (Excel de Windows)", () => {
    const utf8 = new TextEncoder().encode("﻿Nombre\nHerrería\n");
    expect(decodificar(utf8)).toBe("Nombre\nHerrería\n");
    const latin1 = Uint8Array.from([...Buffer.from("Nombre\nHerrer", "latin1"), 0xed, 0x61, 0x0a]);
    expect(decodificar(latin1)).toBe("Nombre\nHerrería\n");
  });

  it("marca duplicados contra la base y dentro del mismo archivo, por nombre normalizado y por CUIT", () => {
    const existentes = indexarExistentes([existente("a", "Herrería López"), existente("b", "Otro", "30-71234567-1")]);
    const filas = revisar("Nombre,CUIT\nHerrería López S.A.,\nOtra,30-71234567-1\nNueva,\nNUEVA,\nDistinta,20-12345678-6\nDistinta 2,20123456786\n", existentes);
    expect(filas.map((f) => [f.estado, f.motivos[0] ?? ""])).toEqual([
      ["existe", "Ya está cargado."],
      ["existe", "Ya está cargado."],
      ["nuevo", ""],
      ["existe", "Está repetido en el archivo."],
      ["nuevo", ""],
      ["existe", "Está repetido en el archivo."],
    ]);
  });

  it("marca para revisar: sin nombre o CUIT mal escrito; el teléfono raro se guarda vacío con aviso", () => {
    const filas = revisar("Nombre,Teléfono,CUIT\n,1153038409,\nTaller,abc 123,\nGomería,,30-71234567-9\nKiosco,+54 9 11 5303-8409,\n");
    expect(filas[0]).toMatchObject({ estado: "revisar", motivos: ["Falta el nombre."] });
    expect(filas[1]).toMatchObject({ estado: "nuevo", telefono: null, avisos: ["El teléfono no se entiende: se guarda vacío."] });
    expect(filas[2]).toMatchObject({ estado: "revisar", motivos: ["El CUIT está mal escrito."] });
    expect(filas[3]).toMatchObject({ estado: "nuevo", telefono: "+5491153038409" });
  });

  it("¿Paga alquiler? acepta Sí, si, x o 1; lo demás es No", () => {
    const filas = revisar("Nombre,¿Paga alquiler?\nA,Sí\nB,si\nC,X\nD,No\nE,\n");
    expect(filas.map((f) => f.pagaAlquiler)).toEqual([true, true, true, false, false]);
  });

  it("lo que se manda a la base pasa por zod y tiene el teléfono en E.164 y el CUIT con guiones", () => {
    const [f] = revisar("Nombre,Teléfono,CUIT\nTaller,11 5303-8409,20123456786\n");
    expect(paraImportar([f!])).toEqual([
      {
        nombre: "Taller", telefono: "+5491153038409", direccion: null, localidad: null, cuit: "20-12345678-6", condicion_iva: null, email: null,
        contacto: null, razon_social: null, paga_alquiler: false, alquiler_mes_propio: null, lat: null, lng: null, notas: null,
      },
    ]);
  });

  it("sin columna Nombre no hay vista previa", () => {
    expect(filasDesdeTabla(leerCsv("Cliente sin encabezado\n"))).toBeNull();
    expect(filasDesdeTabla([["Teléfono"], ["11"]])).toBeNull();
  });

  it("200 filas se revisan al toque", () => {
    const csv = "Nombre;Teléfono\n" + Array.from({ length: 200 }, (_, i) => `Cliente ${i};11 5303-${String(1000 + i)}`).join("\n");
    const t = performance.now();
    const filas = revisar(csv);
    expect(filas.filter((f) => f.estado === "nuevo")).toHaveLength(200);
    expect(performance.now() - t).toBeLessThan(1000);
  });
});

describe("dirección desde el GPS (cliente rápido)", () => {
  it("arma calle, número y localidad", () => {
    expect(armarDireccion({ road: "Ruta 8", house_number: "1200", town: "Pilar" })).toBe("Ruta 8 1200, Pilar");
    expect(armarDireccion({ suburb: "Villa Rosa", city: "Pilar" })).toBe("Villa Rosa, Pilar");
    expect(armarDireccion(undefined)).toBeNull();
  });
});

describe("registro de errores sin datos personales (Tarea 1)", () => {
  it("saca mails, teléfonos, CUIT, tokens y la fila que copia Postgres", () => {
    const t = limpiarTexto(
      "Failing row contains (abc, Herrería López, +5491153038409). mail juan@gmail.com cuit 30-71234567-1 tel 11 5303-8409 /x?token=secreto eyJhbGciOi.eyJzdWIi.firma",
    );
    expect(t).not.toMatch(/Herrería|5303|juan@|71234567|secreto|eyJ/);
    expect(t).toContain("Failing row contains (…)");
  });
  it("recorta a 4 KB y describe cualquier cosa que se tire", () => {
    expect(limpiarTexto("x".repeat(10_000))).toHaveLength(4096);
    expect(describirError(new TypeError("falló")).mensaje).toBe("TypeError: falló");
    expect(describirError("texto").mensaje).toBe("texto");
    expect(describirError({ a: 1 }).mensaje).toBe('{"a":1}');
  });
});

describe("listado con columnas alineadas con espacios (exportación de otros sistemas)", () => {
  // Mismo formato que el listado de clientes de los últimos 6 meses: una sola columna entre comillas.
  const listado = [
    '"CUIT           RAZON SOCIAL"',
    '"30712345671    TALLER EL EJEMPLO S.R.L."',
    '"12345678   PEREZ JUAN CARLOS"',
    '"30709876542   METALURGICA  DEL  OESTE S A"',
    '"30712345671   TALLER EL EJEMPLO SRL"',
    '""',
  ].join("\n");

  it("separa CUIT y razón social, y usa la razón social como nombre", () => {
    const filas = revisar(listado);
    expect(filas).toHaveLength(4);
    expect(filas[0]!.motivos).toEqual([]);
    expect(filas[0]).toMatchObject({ nombre: "TALLER EL EJEMPLO S.R.L.", cuit: "30-71234567-1", estado: "nuevo", razonSocial: "" });
    // Espacios dobles de más dentro del nombre: lo que sobra se junta en la última columna.
    expect(filas[2]!.nombre).toBe("METALURGICA DEL OESTE S A");
  });

  it("un DNI no es un CUIT mal escrito: se importa y queda en las notas", () => {
    const dni = revisar(listado)[1]!;
    expect(dni.estado).toBe("nuevo");
    expect(dni.cuit).toBe("");
    expect(dni.notas).toBe("DNI 12345678");
    expect(dni.avisos).toContain("Tiene DNI y no CUIT: el DNI queda en las notas.");
  });

  it("el mismo CUIT dos veces: el segundo queda para revisar", () => {
    expect(revisar(listado)[3]!.estado).not.toBe("nuevo");
  });

  it("una planilla con columnas de verdad no se toca", () => {
    expect(revisar("Nombre;Teléfono\nHerrería López  Hnos;1155550001")[0]!.nombre).toBe("Herrería López  Hnos");
  });
});
