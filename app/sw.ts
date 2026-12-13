/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { CacheFirst, ExpirationPlugin, NetworkOnly, Serwist, StaleWhileRevalidate } from "serwist";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { CAMPO_ARCHIVOS, guardarCompartidos, PANTALLA_COMPARTIDA, RUTA_COMPARTIR } from "../lib/compartidos";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

/**
 * Service worker (§3 y §10): cachea solo el *shell* (JS, CSS, fuentes e imágenes de la marca).
 * Nunca datos: páginas, Server Actions, Supabase y remitos van siempre a la red.
 * Si no hay red al abrir una pantalla, muestra /sin-conexion.
 */
const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      matcher: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith("/_next/static/"),
      handler: new CacheFirst({
        cacheName: "shell-estatico",
        plugins: [new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 })],
      }),
    },
    {
      matcher: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith("/marca/"),
      handler: new StaleWhileRevalidate({ cacheName: "shell-marca" }),
    },
    {
      // Lector de códigos (zxing) para los celulares sin BarcodeDetector nativo, como el iPhone.
      matcher: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith("/zxing/"),
      handler: new CacheFirst({ cacheName: "shell-lector" }),
    },
    {
      // Todo lo demás (páginas, datos, Supabase, remitos): solo red.
      matcher: () => true,
      handler: new NetworkOnly(),
    },
  ],
  fallbacks: {
    entries: [
      {
        url: "/sin-conexion",
        matcher: ({ request }) => request.destination === "document",
      },
    ],
  },
});

/**
 * "Compartir" de Android hacia la app (share_target del manifest): Android manda los archivos por POST.
 * Se guardan en el celu y se abre "Cargar factura"; si no hay sesión o falta la clave, el login
 * vuelve a esa pantalla y los archivos siguen ahí. Va antes que Serwist para atender el POST.
 */
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "POST" || url.origin !== self.location.origin || url.pathname !== RUTA_COMPARTIR) return;
  event.respondWith(
    (async () => {
      try {
        const datos = await event.request.formData();
        const archivos = datos.getAll(CAMPO_ARCHIVOS).filter((a): a is File => a instanceof File);
        const guardados = await guardarCompartidos(archivos);
        return Response.redirect(new URL(guardados ? PANTALLA_COMPARTIDA : `${PANTALLA_COMPARTIDA}?sin_archivo=1`, url.origin).href, 303);
      } catch {
        return Response.redirect(new URL(`${PANTALLA_COMPARTIDA}?sin_archivo=1`, url.origin).href, 303);
      }
    })(),
  );
});

serwist.addEventListeners();
