// Corre la CLI de Supabase con las variables de .env.local (token y clave de la base).
// Uso: node scripts/supabase.mjs <argumentos de supabase>
// Con --tipos genera lib/supabase/tipos.ts con el encabezado.
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";

try {
  process.loadEnvFile(".env.local");
} catch {
  // En CI las variables llegan por el entorno.
}

const args = process.argv.slice(2);
if (args[0] === "--tipos") {
  const r = spawnSync("npx", ["supabase", "gen", "types", "--remote", "--schema", "public", "--lang", "typescript"], {
    shell: true,
    env: process.env,
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });
  if (r.status !== 0) {
    process.stderr.write(r.stderr ?? "");
    process.exit(r.status ?? 1);
  }
  writeFileSync("lib/supabase/tipos.ts", "// Generado con `pnpm db:tipos` (supabase gen types). No editar a mano.\n\n" + r.stdout);
  process.exit(0);
}
const r = spawnSync("npx", ["supabase", ...args], { stdio: "inherit", shell: true, env: process.env });
process.exit(r.status ?? 1);
