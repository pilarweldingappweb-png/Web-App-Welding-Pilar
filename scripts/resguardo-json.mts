// Uso: npx tsx --env-file=.env.local scripts/resguardo-json.mts "C:/ruta/fuera/del/repo"
import { createClient } from "@supabase/supabase-js";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Resguardo de los datos de todas las tablas de public en JSON, fuera del repo. La estructura está en supabase/migrations.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const clave = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const a = createClient(url, clave, { auth: { persistSession: false } });
const r = await fetch(`${url}/rest/v1/`, { headers: { apikey: clave, Authorization: `Bearer ${clave}`, Accept: "application/openapi+json" } });
const api = (await r.json()) as { definitions?: Record<string, unknown>; paths?: Record<string, unknown> };
const tablas = Object.keys(api.paths ?? {}).filter((p) => p !== "/" && !p.startsWith("/rpc/")).map((p) => p.slice(1));
const sello = new Date().toISOString().replace(/[:.]/g, "-");
const dir = join(process.argv[2]!, `resguardo-${sello}`);
mkdirSync(dir, { recursive: true });
const resumen: Record<string, number> = {};
for (const t of tablas) {
  const filas: unknown[] = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await a.from(t).select("*").range(desde, desde + 999);
    if (error) throw new Error(`${t}: ${error.message}`);
    filas.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  writeFileSync(join(dir, `${t}.json`), JSON.stringify(filas, null, 1));
  resumen[t] = filas.length;
}
writeFileSync(join(dir, "_resumen.json"), JSON.stringify({ fecha: new Date().toISOString(), tablas: resumen }, null, 2));
console.log(dir);
console.log(resumen);
