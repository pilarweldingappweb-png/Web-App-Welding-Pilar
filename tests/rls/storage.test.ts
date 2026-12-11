import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { clienteAdmin, clienteAnonimo, clienteComo, type Cliente } from "./ayuda";

/** Prueba 10.6: facturas, comprobantes y firmas no se abren sin sesión ni con un link directo. */

const admin = clienteAdmin();
let duenio: Cliente;
let empleado: Cliente;
const ruta = `prueba-${Date.now()}/archivo.pdf`;
const PDF = new Blob([new TextEncoder().encode("%PDF-1.4\n%%EOF")], { type: "application/pdf" });
const BUCKETS = ["facturas", "comprobantes", "firmas"] as const;

beforeAll(async () => {
  [duenio, empleado] = await Promise.all([clienteComo("duenio"), clienteComo("empleado")]);
  for (const b of BUCKETS) {
    const tipo = b === "firmas" ? "image/png" : "application/pdf";
    const cuerpo = b === "firmas" ? new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: tipo }) : PDF;
    const { error } = await admin.storage.from(b).upload(b === "firmas" ? ruta.replace(".pdf", ".png") : ruta, cuerpo, { contentType: tipo });
    if (error) throw error;
  }
});

afterAll(async () => {
  for (const b of BUCKETS) await admin.storage.from(b).remove([b === "firmas" ? ruta.replace(".pdf", ".png") : ruta]);
});

describe("archivos privados (10.6)", () => {
  it("sin sesión no se bajan ni con la dirección pública", async () => {
    const anon = clienteAnonimo();
    for (const b of BUCKETS) {
      const r = b === "firmas" ? ruta.replace(".pdf", ".png") : ruta;
      const { data } = await anon.storage.from(b).download(r);
      expect(data, b).toBeNull();
      const publica = anon.storage.from(b).getPublicUrl(r).data.publicUrl;
      const res = await fetch(publica);
      expect(res.ok, `${b} por link directo`).toBe(false);
    }
  });

  it("el empleado no baja facturas ni comprobantes; el dueño sí", async () => {
    expect((await empleado.storage.from("facturas").download(ruta)).data).toBeNull();
    expect((await empleado.storage.from("comprobantes").download(ruta)).data).toBeNull();
    expect((await duenio.storage.from("facturas").download(ruta)).data).not.toBeNull();
  });

  it("un link firmado del dueño sí abre (lo usa la cuenta corriente)", async () => {
    const { data } = await duenio.storage.from("facturas").createSignedUrl(ruta, 60);
    expect(data?.signedUrl).toBeTruthy();
    expect((await fetch(data!.signedUrl)).ok).toBe(true);
  });
});
