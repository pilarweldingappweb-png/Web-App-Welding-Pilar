/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { CacheFirst, ExpirationPlugin, NetworkOnly, Serwist, StaleWhileRevalidate } from "serwist";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";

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

serwist.addEventListeners();
