import { createSerwistRoute } from "@serwist/turbopack";

// Versión del shell: el commit que despliega Vercel; en local, una al azar por build.
const revision = process.env.VERCEL_GIT_COMMIT_SHA ?? crypto.randomUUID();

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute({
  swSrc: "app/sw.ts",
  additionalPrecacheEntries: [{ url: "/sin-conexion", revision }],
  useNativeEsbuild: true,
});
