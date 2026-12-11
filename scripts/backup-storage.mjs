// Baja todos los archivos de los buckets de Storage a una carpeta (copia de seguridad, §13).
// Uso: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/backup-storage.mjs <carpeta>
// Para subirlos de vuelta: node scripts/backup-storage.mjs --restaurar <carpeta>
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";

const url = process.env.SUPABASE_URL;
const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !clave) {
  console.error("Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}
const BUCKETS = ["firmas", "remitos", "facturas", "comprobantes", "certificados", "logos"];
const cabeceras = { Authorization: `Bearer ${clave}`, apikey: clave };

async function listar(bucket, prefijo = "") {
  const r = await fetch(`${url}/storage/v1/object/list/${bucket}`, {
    method: "POST",
    headers: { ...cabeceras, "Content-Type": "application/json" },
    body: JSON.stringify({ prefix: prefijo, limit: 1000, offset: 0 }),
  });
  if (!r.ok) throw new Error(`No se pudo listar ${bucket}/${prefijo}: ${r.status}`);
  const items = await r.json();
  const archivos = [];
  for (const it of items) {
    const ruta = prefijo ? `${prefijo}/${it.name}` : it.name;
    if (it.id === null) archivos.push(...(await listar(bucket, ruta)));
    else archivos.push(ruta);
  }
  return archivos;
}

async function bajar(destino) {
  let total = 0;
  for (const bucket of BUCKETS) {
    for (const ruta of await listar(bucket)) {
      const r = await fetch(`${url}/storage/v1/object/${bucket}/${ruta}`, { headers: cabeceras });
      if (!r.ok) throw new Error(`No se pudo bajar ${bucket}/${ruta}: ${r.status}`);
      const archivo = join(destino, bucket, ruta);
      await mkdir(dirname(archivo), { recursive: true });
      await writeFile(archivo, Buffer.from(await r.arrayBuffer()));
      total++;
    }
  }
  console.log(`Listo: ${total} archivos en ${destino}`);
}

const TIPOS = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
function tipo(archivo) {
  return TIPOS[archivo.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream";
}

async function* recorrer(carpeta) {
  for (const e of await readdir(carpeta, { withFileTypes: true })) {
    const p = join(carpeta, e.name);
    if (e.isDirectory()) yield* recorrer(p);
    else yield p;
  }
}

async function restaurar(origen) {
  let total = 0;
  for (const bucket of BUCKETS) {
    const base = join(origen, bucket);
    try {
      for await (const archivo of recorrer(base)) {
        const ruta = relative(base, archivo).split("\\").join("/");
        const r = await fetch(`${url}/storage/v1/object/${bucket}/${ruta}`, {
          method: "POST",
          headers: { ...cabeceras, "x-upsert": "true", "Content-Type": tipo(archivo) },
          body: await readFile(archivo),
        });
        if (!r.ok) throw new Error(`No se pudo subir ${bucket}/${ruta}: ${r.status}`);
        total++;
      }
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
  }
  console.log(`Listo: ${total} archivos subidos`);
}

const [modo, carpeta] = process.argv[2] === "--restaurar" ? ["restaurar", process.argv[3]] : ["bajar", process.argv[2]];
if (!carpeta) {
  console.error("Indicá la carpeta.");
  process.exit(1);
}
await (modo === "restaurar" ? restaurar(carpeta) : bajar(carpeta));
