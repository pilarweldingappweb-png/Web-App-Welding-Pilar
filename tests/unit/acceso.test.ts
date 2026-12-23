import { describe, expect, it } from "vitest";
import {
  destinoSeguro,
  esRutaPublica,
  esRutaSoloDuenio,
  esquemaUsuarioNuevo,
  mailDeIngreso,
} from "@/lib/acceso";
import { codigoDeError, detalleDeError, mensajeDeError } from "@/lib/errores";
import { marcarSinSesion } from "@/lib/sesion-perdida";

describe("mailDeIngreso (§8.10)", () => {
  it("agrega el dominio de usuarios si no hay @", () => {
    expect(mailDeIngreso("cesar")).toBe("cesar@usuarios.weldingpilar.com.ar");
    expect(mailDeIngreso("  Cesar ")).toBe("cesar@usuarios.weldingpilar.com.ar");
  });
  it("deja el mail como está, en minúsculas", () => {
    expect(mailDeIngreso("Weldingpilar@hotmail.com")).toBe("weldingpilar@hotmail.com");
  });
});

describe("esquemaUsuarioNuevo", () => {
  it("acepta nombre, usuario y contraseña de 6 o más", () => {
    const r = esquemaUsuarioNuevo.safeParse({ nombre: "César", usuario: "Cesar", contrasena: "123456" });
    expect(r.success).toBe(true);
    expect(r.success && r.data.usuario).toBe("cesar");
  });
  it("rechaza contraseña corta y usuario con espacios", () => {
    expect(esquemaUsuarioNuevo.safeParse({ nombre: "C", usuario: "ce sar", contrasena: "123456" }).success).toBe(false);
    expect(esquemaUsuarioNuevo.safeParse({ nombre: "C", usuario: "cesar", contrasena: "12345" }).success).toBe(false);
  });
});

describe("rutas (§7)", () => {
  it("públicas: login, remito público, salud", () => {
    expect(esRutaPublica("/login")).toBe(true);
    expect(esRutaPublica("/r/abc123")).toBe(true);
    expect(esRutaPublica("/api/salud")).toBe(true);
    // El POST de "Compartir" solo redirige: la pantalla que carga la factura sí pide sesión.
    expect(esRutaPublica("/compartir/factura")).toBe(true);
    expect(esRutaPublica("/facturas/compartida")).toBe(false);
    expect(esRutaPublica("/")).toBe(false);
    expect(esRutaPublica("/clave")).toBe(false);
    expect(esRutaPublica("/remitos/1")).toBe(false);
  });
  it("solo dueño: cobros, configuración, hoja de vida, facturas", () => {
    for (const r of ["/cobros", "/configuracion/usuarios", "/tubos", "/tubos/abc", "/tandas/1", "/clientes/x/factura/nueva", "/mapa", "/facturas/compartida", "/clientes/x/editar"]) {
      expect(esRutaSoloDuenio(r), r).toBe(true);
    }
  });
  it("el empleado puede escanear, accionar, visitar y cargar pagos", () => {
    for (const r of ["/", "/escanear", "/tubos/00000000-0000-4000-b000-000000000001/accion", "/tubos/de-cliente", "/visita/cliente", "/visita/cliente/nuevo", "/visita/1", "/remitos/1", "/clientes", "/clientes/00000000-0000-4000-b000-000000000001", "/clientes/00000000-0000-4000-b000-000000000001/pago", "/camion", "/avisos", "/clave"]) {
      expect(esRutaSoloDuenio(r), r).toBe(false);
    }
  });
  it("QA 14/12: todo lo demás dentro de /clientes y /tubos manda al empleado al Inicio, exista o no", () => {
    for (const r of ["/clientes/cargar", "/clientes/nuevo", "/clientes/importar", "/clientes/00000000-0000-4000-b000-000000000001/factura", "/clientes/00000000-0000-4000-b000-000000000001/editar", "/clientes/00000000-0000-4000-b000-000000000001/otra", "/tubos/00000000-0000-4000-b000-000000000001", "/tubos/nuevo", "/tubos/abc/accion"]) {
      expect(esRutaSoloDuenio(r), r).toBe(true);
    }
  });
  it("destinoSeguro solo acepta rutas internas", () => {
    expect(destinoSeguro("/clientes")).toBe("/clientes");
    expect(destinoSeguro("//malo.com")).toBe("/");
    expect(destinoSeguro("https://malo.com")).toBe("/");
    expect(destinoSeguro("/login")).toBe("/");
    expect(destinoSeguro(null)).toBe("/");
  });
});

describe("errores (§11)", () => {
  it("traduce códigos de la base", () => {
    expect(codigoDeError({ message: "ph_vencida", code: "P0001" })).toBe("ph_vencida");
    expect(mensajeDeError({ message: "requiere_confirmacion" })).toBe("Confirmá para seguir.");
    expect(detalleDeError({ message: "requiere_confirmacion", details: "Figura en GLO, ¿lo movés?" })).toBe(
      "Figura en GLO, ¿lo movés?",
    );
  });
  it("traduce Postgres, Auth y red", () => {
    expect(codigoDeError({ code: "23505", message: "duplicate key value" })).toBe("duplicado");
    expect(codigoDeError({ code: "42501", message: "permission denied" })).toBe("sin_permiso");
    // Sin sesión, el mismo rechazo es una sesión vencida (QA 18/12, F-02).
    marcarSinSesion(true);
    expect(codigoDeError({ code: "42501", message: "permission denied" })).toBe("sesion_vencida");
    marcarSinSesion(false);
    expect(codigoDeError({ code: "invalid_credentials", message: "Invalid login credentials" })).toBe("credenciales");
    expect(codigoDeError({ code: "user_banned", message: "User is banned" })).toBe("desactivado");
    expect(codigoDeError(new TypeError("Failed to fetch"))).toBe("sin_conexion");
    // Red que no contesta: fetchConCorte corta con TimeoutError (QA de entrega, pago sin conexión).
    expect(codigoDeError(new DOMException("The operation timed out.", "TimeoutError"))).toBe("sin_conexion");
    expect(codigoDeError(new DOMException("signal is aborted without reason", "AbortError"))).toBe("sin_conexion");
  });
  it("nunca devuelve texto técnico", () => {
    const m = mensajeDeError({ message: "relation \"x\" does not exist", code: "42P01" });
    expect(m).toBe("Algo salió mal. Probá de nuevo en un rato.");
  });
});
