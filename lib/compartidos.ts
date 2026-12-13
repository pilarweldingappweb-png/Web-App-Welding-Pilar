/**
 * Archivos compartidos hacia la app ("Compartir" de Android con la app instalada).
 * El service worker los recibe y los guarda acá, en el celu, hasta cargarlos como factura:
 * así no se pierden si todavía no hay sesión o falta la clave. Lo usan el service worker y la página,
 * por eso solo usa IndexedDB (sin DOM ni React).
 */

/** Ruta a la que Android manda los archivos (manifest → share_target.action). */
export const RUTA_COMPARTIR = "/compartir/factura";
/** Pantalla que los carga como factura. */
export const PANTALLA_COMPARTIDA = "/facturas/compartida";
/** Nombre del campo de archivos en el formulario que arma Android. */
export const CAMPO_ARCHIVOS = "archivos";
/** Tipos que acepta (el manifest y el service worker). */
export const TIPOS_ACEPTADOS = ["application/pdf", "image/*"];
/** Un archivo compartido que no se cargó se borra solo a los 7 días. */
export const VIDA_MS = 7 * 24 * 60 * 60 * 1000;

export type Compartido = { id: number; nombre: string; tipo: string; datos: Blob; recibido: number };

const BASE = "wp-compartidos";
const TABLA = "archivos";

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, mal) => {
    const pedido = indexedDB.open(BASE, 1);
    pedido.onupgradeneeded = () => {
      pedido.result.createObjectStore(TABLA, { keyPath: "id", autoIncrement: true });
    };
    pedido.onsuccess = () => ok(pedido.result);
    pedido.onerror = () => mal(pedido.error);
  });
}

async function conTabla<T>(modo: IDBTransactionMode, hacer: (t: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await abrir();
  try {
    return await new Promise<T | undefined>((ok, mal) => {
      const tx = db.transaction(TABLA, modo);
      const pedido = hacer(tx.objectStore(TABLA));
      tx.oncomplete = () => ok(pedido ? pedido.result : undefined);
      tx.onerror = () => mal(tx.error);
      tx.onabort = () => mal(tx.error);
    });
  } finally {
    db.close();
  }
}

/** ¿Es un PDF o una imagen? Algunas apps mandan el PDF sin tipo: se mira la extensión. */
export function esTipoAceptado(tipo: string, nombre: string): boolean {
  if (tipo === "application/pdf" || tipo.startsWith("image/")) return true;
  return !tipo && /\.(pdf|jpe?g|png|webp|heic)$/i.test(nombre);
}

/** Guarda los archivos recibidos, en el orden en que llegaron. Devuelve cuántos se guardaron. */
export async function guardarCompartidos(archivos: File[], ahora = Date.now()): Promise<number> {
  const validos = archivos.filter((a) => a.size > 0 && esTipoAceptado(a.type, a.name));
  if (!validos.length) return 0;
  await conTabla("readwrite", (t) => {
    for (const a of validos) {
      const tipo = a.type || (/\.pdf$/i.test(a.name) ? "application/pdf" : "application/octet-stream");
      t.add({ nombre: a.name || "factura", tipo, datos: a, recibido: ahora });
    }
  });
  return validos.length;
}

/** Los pendientes, del más viejo al más nuevo. Borra antes los de más de 7 días. */
export async function leerCompartidos(ahora = Date.now()): Promise<Compartido[]> {
  const todos = (await conTabla<Compartido[]>("readonly", (t) => t.getAll() as IDBRequest<Compartido[]>)) ?? [];
  const viejos = todos.filter((c) => ahora - c.recibido > VIDA_MS);
  if (viejos.length) await conTabla("readwrite", (t) => viejos.forEach((c) => t.delete(c.id)));
  return todos.filter((c) => ahora - c.recibido <= VIDA_MS).sort((a, b) => a.id - b.id);
}

export async function borrarCompartido(id: number): Promise<void> {
  await conTabla("readwrite", (t) => t.delete(id));
}

/** El archivo guardado como `File`, para el formulario de la factura. */
export function comoArchivo(c: Compartido): File {
  return new File([c.datos], c.nombre, { type: c.tipo });
}
