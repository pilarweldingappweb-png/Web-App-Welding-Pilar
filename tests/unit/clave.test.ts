import { describe, expect, it } from "vitest";
import {
  ITERACIONES_CLAVE,
  borrarRegistro,
  crearRegistroClave,
  guardarRegistro,
  leerIntentos,
  leerRegistro,
  sumarIntento,
  venceBloqueo,
  verificarClave,
} from "@/lib/clave";

class AlmacenMemoria implements Storage {
  private datos = new Map<string, string>();
  get length() {
    return this.datos.size;
  }
  clear() {
    this.datos.clear();
  }
  getItem(k: string) {
    return this.datos.get(k) ?? null;
  }
  key(i: number) {
    return [...this.datos.keys()][i] ?? null;
  }
  removeItem(k: string) {
    this.datos.delete(k);
  }
  setItem(k: string, v: string) {
    this.datos.set(k, v);
  }
}

describe("clave de 4 números (§8.6)", () => {
  it("usa PBKDF2 con 150.000 iteraciones y sal aleatoria", async () => {
    const a = await crearRegistroClave("1958");
    const b = await crearRegistroClave("1958");
    expect(a.iteraciones).toBe(ITERACIONES_CLAVE);
    expect(a.sal).not.toBe(b.sal);
    expect(a.hash).not.toBe(b.hash);
  });

  it("verifica la clave correcta y rechaza las otras", async () => {
    const r = await crearRegistroClave("2468", 1000);
    expect(await verificarClave("2468", r)).toBe(true);
    expect(await verificarClave("2469", r)).toBe(false);
    expect(await verificarClave("246", r)).toBe(false);
    expect(await verificarClave("abcd", r)).toBe(false);
  });

  it("rechaza claves que no son de 4 números", async () => {
    await expect(crearRegistroClave("12345")).rejects.toThrow();
  });

  it("guarda por usuario y cuenta intentos", async () => {
    const almacen = new AlmacenMemoria();
    const r = await crearRegistroClave("1958", 1000);
    guardarRegistro(almacen, "u1", r);
    expect(leerRegistro(almacen, "u1")).toEqual(r);
    expect(leerRegistro(almacen, "u2")).toBeNull();
    expect(sumarIntento(almacen, "u1")).toBe(1);
    expect(sumarIntento(almacen, "u1")).toBe(2);
    expect(leerIntentos(almacen, "u1")).toBe(2);
    borrarRegistro(almacen, "u1");
    expect(leerRegistro(almacen, "u1")).toBeNull();
    expect(leerIntentos(almacen, "u1")).toBe(0);
  });

  it("ignora un registro roto", () => {
    const almacen = new AlmacenMemoria();
    almacen.setItem("wp-clave:u1", "{no es json");
    expect(leerRegistro(almacen, "u1")).toBeNull();
  });

  it("vence a los 10 minutos sin uso", () => {
    const ahora = 1_000_000_000;
    expect(venceBloqueo(ahora - 9 * 60_000, ahora)).toBe(false);
    expect(venceBloqueo(ahora - 10 * 60_000 - 1, ahora)).toBe(true);
    expect(venceBloqueo(null, ahora)).toBe(true);
  });
});
