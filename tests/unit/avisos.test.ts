import { describe, expect, it } from "vitest";
import { agruparAvisos, textoAviso, tituloSeccion, type Aviso } from "@/lib/avisos";
import { formatearDinero } from "@/lib/dinero";

const base: Aviso = { tipo: "parado", tuboId: "t", codigo: "P001", clienteId: "c", cliente: "Taller Gómez", telefono: null, fecha: "2026-10-01", dias: 70, monto: null, refId: null, detalle: "paga", enRecorrido: false };

describe("avisos (§8.4)", () => {
  it("8.2 · la prueba vencida va arriba de todo y las secciones vacías no aparecen", () => {
    const g = agruparAvisos([
      { ...base, tipo: "sin_movimiento", dias: 130, detalle: "galpon_vacio" },
      { ...base, tipo: "ph_vencida", fecha: "2026-12-01", dias: 10, detalle: "cliente" },
      base,
    ]);
    expect(g.map((s) => s.tipo)).toEqual(["ph_vencida", "parado", "sin_movimiento"]);
  });
  it("8.1, 8.3 y 8.4 · dicen dónde está el tubo", () => {
    expect(textoAviso({ ...base, tipo: "ph_por_vencer", fecha: "2026-12-31", dias: 20, detalle: "cliente" }, formatearDinero).bajada).toBe("Faltan 20 días. En Taller Gómez.");
    expect(textoAviso(base, formatearDinero)).toEqual({ titulo: "P001 en Taller Gómez", bajada: "Hace 70 días · paga alquiler." });
    expect(textoAviso({ ...base, tipo: "sin_movimiento", cliente: null, dias: 130, detalle: "galpon_vacio" }, formatearDinero).bajada).toBe("Último lugar: Vacío, en tu galpón.");
    expect(tituloSeccion("parado", { parado: 60, sinMovimiento: 120 })).toBe("Parados hace más de 60 días");
  });
  it("deuda con monto y atraso", () => {
    const t = textoAviso({ ...base, tipo: "deuda_vencida", codigo: "0001-23", monto: 20000, fecha: "2026-11-10", dias: 31 }, formatearDinero);
    expect(t.titulo).toBe("Taller Gómez · $20.000");
    expect(t.bajada).toBe("Factura N° 0001-23 vencida el 10/11/2026 (31 días de atraso).");
  });
});

import { claveAviso, cuentaParaAtender } from "@/lib/avisos";
import { contarNuevos } from "@/lib/avisos-vistos";

describe("globito de avisos nuevos (QA 13/12)", () => {
  const fila = (tipo: string, tubo: string, fecha: string, en_recorrido = false) => ({ tipo, tubo_id: tubo, ref_id: null, cliente_id: "c", fecha, en_recorrido });

  it("cuenta solo los que no viste; un tubo que vuelve a quedar parado en otra estadía es nuevo", () => {
    const vistos = new Set([claveAviso(fila("parado", "t1", "2026-10-01"))]);
    const ahora = [fila("parado", "t1", "2026-10-01"), fila("ph_vencida", "t2", "2026-11-01"), fila("parado", "t1", "2026-12-01")].map(claveAviso);
    expect(contarNuevos(ahora, vistos)).toBe(2);
  });

  it("los parados de clientes que ya están en el recorrido no suman", () => {
    const filas = [fila("parado", "t1", "2026-10-01", true), fila("parado", "t2", "2026-10-01"), fila("ph_vencida", "t3", "2026-11-01")];
    expect(cuentaParaAtender(filas).map((f) => f.tubo_id)).toEqual(["t2", "t3"]);
  });
});
