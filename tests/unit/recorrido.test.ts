import { describe, expect, it } from "vitest";
import { linkGoogleMaps, moverParada, type ParadaRecorrido } from "@/lib/recorrido";

const p = (id: string, extra: Partial<ParadaRecorrido> = {}): ParadaRecorrido => ({
  id, orden: 0, hecha: false, clienteId: id, nombre: `Cliente ${id}`, direccion: null, lat: -34.4, lng: -58.9, pagaAlquiler: false, phPorVencer: false, pedido: null, ...extra,
});

describe("recorrido (§9.16)", () => {
  it("8.12 · Google Maps con las paradas que faltan, en orden; la última es el destino", () => {
    const url = new URL(linkGoogleMaps([p("a", { hecha: true }), p("b", { lat: -34.1, lng: -58.1 }), p("c", { lat: null, lng: null, direccion: "Rivadavia 100" }), p("d", { lat: -34.2, lng: -58.2 })])!);
    expect(url.origin + url.pathname).toBe("https://www.google.com/maps/dir/");
    expect(url.searchParams.get("api")).toBe("1");
    expect(url.searchParams.get("destination")).toBe("-34.2,-58.2");
    expect(url.searchParams.get("waypoints")).toBe("-34.1,-58.1|Rivadavia 100, Pilar, Buenos Aires");
  });
  it("sin paradas pendientes no hay link", () => {
    expect(linkGoogleMaps([p("a", { hecha: true })])).toBeNull();
  });
  it("8.11 · subir y bajar paradas", () => {
    expect(moverParada(["a", "b", "c"], "c", -1)).toEqual(["a", "c", "b"]);
    expect(moverParada(["a", "b", "c"], "a", -1)).toEqual(["a", "b", "c"]);
  });
});
