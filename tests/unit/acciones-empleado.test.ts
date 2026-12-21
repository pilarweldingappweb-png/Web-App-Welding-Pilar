import { describe, expect, it } from "vitest";
import { ordenarAcciones } from "@/components/features/movimientos/accionTubo";

// 21/12: lo que el empleado no puede hacer no aparece en su pantalla.
describe("acciones del empleado", () => {
  it("con la prueba vencida en el galpón no tiene nada para hacer", () => {
    expect(ordenarAcciones({ estado: "galpon_lleno", esDuenio: false, enVisita: false, phVencida: true }).acciones).toEqual([]);
    expect(ordenarAcciones({ estado: "galpon_vacio", esDuenio: false, enVisita: false, phVencida: true }).acciones).toEqual([]);
  });
  it("con la prueba vencida en un cliente igual lo puede retirar", () => {
    expect(ordenarAcciones({ estado: "cliente", esDuenio: false, enVisita: false, phVencida: true }).acciones).toEqual(["retiro", "retiro_lleno"]);
  });
  it("nunca le ofrece mandar a prueba ni a recarga", () => {
    for (const estado of ["galpon_lleno", "galpon_vacio", "camion", "cliente", "recarga"] as const) {
      const { acciones } = ordenarAcciones({ estado, esDuenio: false, enVisita: false, phVencida: false });
      expect(acciones).not.toContain("envio_prueba");
      expect(acciones).not.toContain("envio_recarga");
      expect(acciones).not.toContain("vuelta_recarga");
    }
  });
  it("el dueño con la prueba vencida tiene primero mandarlo a prueba", () => {
    expect(ordenarAcciones({ estado: "galpon_lleno", esDuenio: true, enVisita: false, phVencida: true }).acciones[0]).toBe("envio_prueba");
  });
});
