import { afterEach, describe, expect, it, vi } from "vitest";
import { leerRespuestaOsrm, pedirRutaAuto, textoRuta } from "@/lib/ruta-auto";

const respuesta = {
  code: "Ok",
  routes: [{ distance: 23_400, duration: 2_460, geometry: { type: "LineString", coordinates: [[-58.91, -34.46], [-58.9, -34.45], [-58.88, -34.44]] as [number, number][] } }],
};
const paradas = [{ lat: -34.46, lng: -58.91 }, { lat: -34.44, lng: -58.88 }];

afterEach(() => vi.unstubAllGlobals());

describe("camino en auto del recorrido", () => {
  it("da vuelta las coordenadas de OSRM ([lng, lat]) a [lat, lng] para Leaflet", () => {
    expect(leerRespuestaOsrm(respuesta)).toEqual({ linea: [[-34.46, -58.91], [-34.45, -58.9], [-34.44, -58.88]], metros: 23_400, segundos: 2_460 });
  });

  it("sin camino (NoRoute o vacío) devuelve null", () => {
    expect(leerRespuestaOsrm({ code: "NoRoute" })).toBeNull();
    expect(leerRespuestaOsrm({ code: "Ok", routes: [] })).toBeNull();
  });

  it("distancia y tiempo en castellano", () => {
    expect(textoRuta(23_400, 2_460)).toBe("23 km · 41 min");
    expect(textoRuta(4_350, 600)).toBe("4,4 km · 10 min");
    expect(textoRuta(780, 20)).toBe("800 m · 1 min");
    expect(textoRuta(90_000, 4_200)).toBe("90 km · 1 h 10 min");
  });

  it("pide las paradas en orden, en auto, y guarda la respuesta", async () => {
    const fetchFalso = vi.fn<(url: string) => Promise<Response>>(async () => new Response(JSON.stringify(respuesta)));
    vi.stubGlobal("fetch", fetchFalso);
    const r = await pedirRutaAuto(paradas);
    expect(r?.metros).toBe(23_400);
    expect(String(fetchFalso.mock.calls[0]![0])).toContain("/driving/-58.91000,-34.46000;-58.88000,-34.44000?");
    await pedirRutaAuto(paradas);
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  it("si el servicio no responde o da error, null (queda la línea punteada)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("network error"); }));
    expect(await pedirRutaAuto([{ lat: -34.1, lng: -58.1 }, { lat: -34.2, lng: -58.2 }])).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    expect(await pedirRutaAuto([{ lat: -34.3, lng: -58.3 }, { lat: -34.4, lng: -58.4 }])).toBeNull();
    expect(await pedirRutaAuto([{ lat: -34.3, lng: -58.3 }])).toBeNull();
  });
});
