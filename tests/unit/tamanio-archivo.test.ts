import { describe, expect, it } from "vitest";
import { tamanioArchivo } from "@/lib/tamanio-archivo";

describe("tamanioArchivo", () => {
  it("un archivo chico se muestra en KB y nunca como 0", () => {
    expect(tamanioArchivo(864)).toBe("1 KB");
    expect(tamanioArchivo(300 * 1024)).toBe("300 KB");
  });
  it("desde 1 MB se muestra en MB con coma decimal", () => {
    expect(tamanioArchivo(2.4 * 1024 * 1024)).toBe("2,4 MB");
  });
});
