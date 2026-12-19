"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Download, FileText, Upload } from "lucide-react";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button, ButtonLink, claseBoton } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { Selector } from "@/components/ui/Selector";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/cn";
import { frase, mensajeDeError } from "@/lib/errores";
import {
  NOMBRE_CAMPO,
  analizarTabla,
  decodificar,
  esLinkCortoDeMaps,
  esquemaCompletar,
  filasDeTabla,
  indexarExistentes,
  leerCsv,
  paraImportar,
  revisarFilas,
  type Campo as CampoCliente,
  type ClienteExistente,
  type Destino,
  type FilaCruda,
  type FilaRevisada,
  type Tabla,
} from "@/lib/importar-clientes";
import { clientesDeFacturas, clientesDeTxtVentas, esFacturaArca, tablaDeLista, type ClienteLeido } from "@/lib/importar-fuentes";
import { conPlazo, paginasDePdf, type PdfJs } from "@/lib/pdf-texto";
import { leerXlsx, planillaModelo } from "@/lib/planilla-clientes";
import { supabaseNavegador } from "@/lib/supabase/navegador";

const TAMANIO_MAXIMO = 10 * 1024 * 1024;
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const NO_SE_PUDO_PDF = "No pudimos leer este PDF. Probá con la planilla modelo o con las facturas del Facturador Móvil.";

/** Lo que salió de cada archivo: una planilla (con columnas para elegir) o clientes ya armados. */
type Fuente = { archivo: string; tipo: "tabla"; tabla: Tabla } | { archivo: string; tipo: "clientes"; clientes: ClienteLeido[] };
type Lectura = { archivo: string; texto: string; ok: boolean };
type Resultado = { cargados: number; existian: number; completados: number };

const DESTINOS: { valor: Destino; texto: string }[] = [
  ...(Object.entries(NOMBRE_CAMPO) as [CampoCliente, string][]).filter(([c]) => c !== "notas").map(([valor, texto]) => ({ valor, texto })),
  { valor: "notas", texto: "Notas" },
  { valor: "ignorar", texto: "Ignorar" },
];
const esDestino = (v: string): v is Destino => DESTINOS.some((d) => d.valor === v);

/** pdf.js se carga recién al subir un PDF: pesa y solo lo usa esta pantalla. El worker se sirve desde /public. */
async function pdfjs(): Promise<PdfJs> {
  const m = await import("pdfjs-dist");
  m.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  return m as unknown as PdfJs;
}

/** Lee un archivo y dice qué salió (o por qué no). Nunca queda esperando: el PDF tiene un plazo. */
async function leerArchivo(f: File): Promise<{ fuente: Fuente | null; texto: string }> {
  const nombre = f.name.toLowerCase();
  if (f.size > TAMANIO_MAXIMO) return { fuente: null, texto: "Pesa más de 10 MB. Dejá solo la parte de clientes y probá de nuevo." };
  if (nombre.endsWith(".xls")) {
    return { fuente: null, texto: "Es de un Excel viejo (.xls). Abrilo en Excel, elegí Guardar como › Libro de Excel (.xlsx) y subí ese." };
  }
  const datos = new Uint8Array(await f.arrayBuffer());
  if (nombre.endsWith(".xlsx") || nombre.endsWith(".csv")) {
    const tabla = analizarTabla(nombre.endsWith(".csv") ? leerCsv(decodificar(datos)) : await leerXlsx(datos.buffer));
    if (!tabla) return { fuente: null, texto: "No encontramos la columna «Nombre». Usá la planilla modelo o poné «Nombre» en la primera fila." };
    if (tabla.datos.length === 0) return { fuente: null, texto: "La planilla no tiene clientes cargados." };
    return { fuente: { archivo: f.name, tipo: "tabla", tabla }, texto: plural(tabla.datos.length, "fila", "filas") };
  }
  if (nombre.endsWith(".txt")) {
    const texto = decodificar(datos);
    const r = clientesDeTxtVentas(texto, f.name);
    if (r) {
      return {
        fuente: { archivo: f.name, tipo: "clientes", clientes: r.clientes },
        texto: `${plural(r.clientes.length, "cliente", "clientes")} de ${plural(r.renglones, "venta", "ventas")}${r.sinDocumento ? ` (${plural(r.sinDocumento, "venta", "ventas")} a consumidor final sin documento no se cargan)` : ""}`,
      };
    }
    // Un .txt separado por ; o tabulaciones también puede ser una planilla.
    const tabla = analizarTabla(leerCsv(texto.replace(/\t/g, ";")));
    if (tabla?.datos.length) return { fuente: { archivo: f.name, tipo: "tabla", tabla }, texto: plural(tabla.datos.length, "fila", "filas") };
    return { fuente: null, texto: "Este .txt no es el archivo de ventas del Facturador Móvil." };
  }
  if (nombre.endsWith(".pdf") || f.type === "application/pdf") {
    let paginas;
    try {
      paginas = await conPlazo(
        pdfjs().then((p) => paginasDePdf(p, datos)),
        30_000,
      );
    } catch {
      return { fuente: null, texto: NO_SE_PUDO_PDF };
    }
    const textos = paginas.map((r, i) => ({ texto: r.map((x) => x.texto).join("\n"), origen: paginas.length > 1 ? `${f.name}, página ${i + 1}` : f.name }));
    if (textos.every((t) => !t.texto.trim())) return { fuente: null, texto: NO_SE_PUDO_PDF };
    if (textos.some((t) => esFacturaArca(t.texto))) {
      // Las copias (ORIGINAL, DUPLICADO, TRIPLICADO) son la misma factura: el origen es el archivo.
      const { clientes, sinDocumento } = clientesDeFacturas(textos.map((t) => ({ texto: t.texto, origen: f.name })));
      if (clientes.length === 0) {
        return { fuente: null, texto: sinDocumento ? "Es una factura a consumidor final sin documento: no hay cliente para cargar." : NO_SE_PUDO_PDF };
      }
      return { fuente: { archivo: f.name, tipo: "clientes", clientes }, texto: `Factura: ${clientes.map((c) => c.fila.nombre).join(", ")}` };
    }
    const lista = tablaDeLista(paginas.flat());
    const tabla = lista ? analizarTabla(lista) : null;
    if (!tabla || tabla.datos.length === 0) return { fuente: null, texto: NO_SE_PUDO_PDF };
    return { fuente: { archivo: f.name, tipo: "tabla", tabla }, texto: plural(tabla.datos.length, "fila", "filas") };
  }
  return { fuente: null, texto: "Ese tipo de archivo no se puede leer. Subí una planilla (.xlsx o .csv), facturas en PDF o el .txt de ventas." };
}

export function ImportarClientes({ existentes: lista, mapeoGuardado }: { existentes: ClienteExistente[]; mapeoGuardado: Record<string, string> }) {
  const router = useRouter();
  const idArchivo = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const existentes = useMemo(() => indexarExistentes(lista), [lista]);
  const guardado = useMemo(() => Object.fromEntries(Object.entries(mapeoGuardado).filter((e): e is [string, Destino] => esDestino(e[1]))), [mapeoGuardado]);
  const [fuentes, setFuentes] = useState<Fuente[] | null>(null);
  const [lecturas, setLecturas] = useState<Lectura[]>([]);
  const [elegido, setElegido] = useState<Record<string, Destino>>({});
  const [correcciones, setCorrecciones] = useState<Record<number, FilaCruda>>({});
  const [desmarcadas, setDesmarcadas] = useState<Set<number>>(new Set());
  const [sinCompletar, setSinCompletar] = useState<Set<number>>(new Set());
  const [mapsResueltos, setMapsResueltos] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [arrastrando, setArrastrando] = useState(false);

  // Columnas que no se reconocieron, sin repetir entre archivos (se eligen una vez).
  const desconocidas = useMemo(() => {
    const vistas = new Map<string, { clave: string; encabezado: string; ejemplo: string }>();
    for (const f of fuentes ?? []) if (f.tipo === "tabla") for (const d of f.tabla.desconocidas) if (!vistas.has(d.clave)) vistas.set(d.clave, d);
    return [...vistas.values()];
  }, [fuentes]);
  const destinoDe = (clave: string): Destino => elegido[clave] ?? guardado[clave] ?? "notas";

  const { crudas, origenes } = useMemo(() => {
    const crudas: FilaCruda[] = [];
    const origenes: string[] = [];
    const varios = (fuentes?.length ?? 0) > 1;
    const mapeo = Object.fromEntries(desconocidas.map((d) => [d.clave, elegido[d.clave] ?? guardado[d.clave] ?? "notas"])) as Record<string, Destino>;
    for (const f of fuentes ?? []) {
      if (f.tipo === "tabla") {
        filasDeTabla(f.tabla, mapeo).forEach((fila, i) => {
          crudas.push(fila);
          origenes.push(varios ? `${f.archivo}, renglón ${f.tabla.renglones[i]}` : `Renglón ${f.tabla.renglones[i]}`);
        });
      } else {
        for (const c of f.clientes) {
          crudas.push(c.fila);
          origenes.push(c.origen);
        }
      }
    }
    return { crudas, origenes };
  }, [fuentes, desconocidas, elegido, guardado]);

  const conCorrecciones = useMemo(
    () =>
      crudas.map((c, i) => {
        const f = { ...c, ...correcciones[i] };
        const resuelto = f.maps ? mapsResueltos[f.maps.trim()] : undefined;
        return resuelto ? { ...f, maps: resuelto } : f;
      }),
    [crudas, correcciones, mapsResueltos],
  );
  const filas = useMemo(() => (fuentes ? revisarFilas(conCorrecciones, origenes, existentes) : []), [fuentes, conCorrecciones, origenes, existentes]);
  const elegidas = filas.filter((f, i) => f.estado === "nuevo" && !desmarcadas.has(i));
  const aCompletar = filas.flatMap((f, i) => (f.estado === "existe" && f.completar && !sinCompletar.has(i) ? [f.completar] : []));
  const cuenta = (e: FilaRevisada["estado"]) => filas.filter((f) => f.estado === e).length;

  // Links cortos de Google Maps (maps.app.goo.gl): los resuelve el servidor, de a uno.
  useEffect(() => {
    const pendientes = [...new Set(crudas.flatMap((c) => (c.maps && esLinkCortoDeMaps(c.maps) && !(c.maps.trim() in mapsResueltos) ? [c.maps.trim()] : [])))];
    if (pendientes.length === 0) return;
    let cancelado = false;
    void (async () => {
      for (const link of pendientes.slice(0, 50)) {
        let valor = link;
        try {
          const r = await fetch(`/api/maps?link=${encodeURIComponent(link)}`);
          const u = z.object({ ubicacion: z.object({ lat: z.number(), lng: z.number() }).nullable() }).parse(await r.json()).ubicacion;
          if (u) valor = `${u.lat},${u.lng}`;
        } catch {
          // Queda el link: la vista previa avisa que no se pudo sacar la ubicación.
        }
        if (cancelado) return;
        setMapsResueltos((m) => ({ ...m, [link]: valor }));
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [crudas, mapsResueltos]);

  async function bajarModelo() {
    try {
      const blob = await planillaModelo();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "clientes-welding-pilar.xlsx";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }

  async function leer(archivos: File[]) {
    setError(null);
    setResultado(null);
    setFuentes(null);
    setLecturas([]);
    setCorrecciones({});
    setDesmarcadas(new Set());
    setSinCompletar(new Set());
    setLeyendo(true);
    const nuevas: Fuente[] = [];
    const leidas: Lectura[] = [];
    try {
      for (const f of archivos.slice(0, 100)) {
        try {
          const r = await leerArchivo(f);
          if (r.fuente) nuevas.push(r.fuente);
          leidas.push({ archivo: f.name, texto: r.texto, ok: r.fuente !== null });
        } catch {
          leidas.push({ archivo: f.name, texto: "No pudimos leer este archivo.", ok: false });
        }
      }
      const total = nuevas.reduce((a, f) => a + (f.tipo === "tabla" ? f.tabla.datos.length : f.clientes.length), 0);
      if (total > 2000) {
        setError("Son más de 2000 clientes. Partilo en dos partes.");
        setLecturas(leidas);
        return;
      }
      setLecturas(leidas);
      if (nuevas.length === 0) {
        // Un solo archivo: el motivo va como error. Varios: se ven en la lista de archivos.
        if (leidas.length === 1) setError(leidas[0]!.texto);
        return;
      }
      setFuentes(nuevas);
    } finally {
      setLeyendo(false);
      if (entrada.current) entrada.current.value = "";
    }
  }

  function corregir(i: number, campo: keyof FilaCruda, valor: string) {
    setCorrecciones((c) => ({ ...c, [i]: { ...c[i], [campo]: valor } }));
  }

  const alternarEn = (set: typeof setDesmarcadas) => (i: number) =>
    set((d) => {
      const n = new Set(d);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  async function cargar() {
    if (elegidas.length === 0 && aCompletar.length === 0) return;
    setError(null);
    setGuardando(true);
    try {
      const sb = supabaseNavegador();
      let cargados = 0;
      let existian = 0;
      let completados = 0;
      if (elegidas.length) {
        const { data, error: e } = await sb.rpc("importar_clientes", { p_filas: paraImportar(elegidas) });
        if (e) throw e;
        const r = z.object({ cargados: z.number(), existian: z.number() }).parse(data);
        cargados = r.cargados;
        existian = r.existian;
      }
      if (aCompletar.length) {
        const { data, error: e } = await sb.rpc("completar_clientes", { p_filas: esquemaCompletar.parse(aCompletar) });
        if (e) throw e;
        completados = z.number().parse(data);
      }
      // Lo elegido para las columnas desconocidas queda para la próxima vez (no frena si falla).
      if (desconocidas.length) {
        const mapeo = { ...guardado, ...Object.fromEntries(desconocidas.map((d) => [d.clave, destinoDe(d.clave)])) };
        await sb.from("negocio_config").update({ mapeo_columnas: mapeo }).eq("id", 1);
      }
      // Los que la vista previa ya marcó como repetidos también "ya existían".
      setResultado({ cargados, existian: existian + cuenta("existe"), completados });
      setFuentes(null);
      router.refresh();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  }

  if (resultado) {
    const partes = [
      `Se ${resultado.cargados === 1 ? "cargó 1 cliente" : `cargaron ${resultado.cargados} clientes`}.`,
      resultado.completados ? `${resultado.completados === 1 ? "A 1 cliente se le completaron" : `A ${resultado.completados} clientes se les completaron`} los datos que faltaban.` : "",
      resultado.existian ? `${resultado.existian === 1 ? "1 ya existía" : `${resultado.existian} ya existían`}.` : "",
    ];
    return (
      <div className="flex flex-col gap-5">
        <div role="status">
          <AlertRow tono="ok" titulo={partes.filter(Boolean).join(" ")} />
        </div>
        <ButtonLink href="/clientes" tamanio="L" ancho>
          Ver los clientes
        </ButtonLink>
      </div>
    );
  }

  const textoBoton =
    elegidas.length && aCompletar.length
      ? `Cargar ${plural(elegidas.length, "cliente", "clientes")} y completar ${aCompletar.length}`
      : elegidas.length
        ? `Cargar ${plural(elegidas.length, "cliente", "clientes")}`
        : aCompletar.length
          ? `Completar los datos de ${plural(aCompletar.length, "cliente", "clientes")}`
          : "No hay clientes para cargar";

  return (
    <div className="flujo-ancho flex flex-col gap-5">
      {error && (
        <div role="alert" className="compu:max-w-[40rem]">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}

      {lecturas.length > 1 && (
        <ul aria-label="Archivos leídos" className="flex flex-col gap-1.5">
          {lecturas.map((l, i) => (
            <li key={i} className="flex items-start gap-2 text-secundario">
              <FileText aria-hidden className={cn("mt-0.5 size-5 shrink-0", l.ok ? "text-ok" : "text-peligro")} />
              <span className="min-w-0 [overflow-wrap:anywhere]">
                <span className="font-bold">{l.archivo}:</span> {l.texto}
              </span>
            </li>
          ))}
        </ul>
      )}

      {!fuentes && (
        // Compu: a la derecha, una zona para arrastrar los archivos (19/12: antes media pantalla vacía).
        <div className="grid gap-5 compu:grid-cols-[minmax(0,40rem)_minmax(0,1fr)] compu:gap-10">
        <div className="flex flex-col gap-5">
          <p className="text-cuerpo-l">
            Podés subir: la planilla modelo, una planilla tuya (Excel o CSV), facturas del Facturador Móvil (PDF) o el archivo de ventas del Facturador Móvil (.txt).
          </p>
          <p className="text-cuerpo text-tinta-media">Las facturas se pueden subir varias a la vez. Antes de guardar vas a ver qué clientes se cargan.</p>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={idArchivo} className={cn(claseBoton({ tamanio: "L", ancho: true }), "cursor-pointer", leyendo && "pointer-events-none opacity-55")}>
              <Upload aria-hidden className="size-6" />
              {leyendo ? "Leyendo…" : "Subir archivos"}
            </label>
            <input
              ref={entrada}
              id={idArchivo}
              type="file"
              multiple
              accept=".xlsx,.xls,.csv,.pdf,.txt,text/csv,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              className="sr-only"
              disabled={leyendo}
              onChange={(e) => {
                const lista = [...(e.target.files ?? [])];
                if (lista.length) void leer(lista);
              }}
            />
            {leyendo && (
              <p role="status" className="text-secundario text-tinta-media">
                Leyendo los archivos, un momento…
              </p>
            )}
          </div>
          <Button variante="outline" tamanio="M" ancho icono={<Download aria-hidden />} onClick={() => void bajarModelo()}>
            Bajar planilla modelo
          </Button>
        </div>
        <label
          htmlFor={idArchivo}
          onDragOver={(e) => {
            e.preventDefault();
            setArrastrando(true);
          }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastrando(false);
            const lista = [...e.dataTransfer.files];
            if (lista.length && !leyendo) void leer(lista);
          }}
          className={cn(
            "hidden min-h-64 cursor-pointer flex-col items-center justify-center gap-3 rounded-tarjeta border-2 border-dashed p-8 text-center compu:flex",
            arrastrando ? "border-marca bg-hover" : "border-divisor bg-tarjeta hover:bg-hover",
          )}
        >
          <Upload aria-hidden className="size-10 text-tinta-media" />
          <span className="text-h2">Arrastrá los archivos acá</span>
          <span className="text-cuerpo text-tinta-media">Excel, CSV, PDF de facturas o el .txt de ventas</span>
        </label>
        </div>
      )}

      {fuentes && (
        <>
          <p className="text-cuerpo font-bold" role="status">
            {plural(cuenta("nuevo"), "nuevo", "nuevos")} · {plural(cuenta("existe"), "ya existe", "ya existen")} · {plural(cuenta("revisar"), "para revisar", "para revisar")}
          </p>

          {desconocidas.length > 0 && (
            <section aria-labelledby="columnas-desconocidas" className="flex flex-col gap-3 rounded-tarjeta border border-divisor bg-tarjeta p-4">
              <h2 id="columnas-desconocidas" className="text-h3">
                Columnas que no reconocimos
              </h2>
              {desconocidas.map((d) => (
                <div key={d.clave} className="flex flex-col gap-1">
                  <Selector
                    etiqueta={`«${d.encabezado}»: esta columna es`}
                    opciones={DESTINOS}
                    value={destinoDe(d.clave)}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (esDestino(v)) setElegido((m) => ({ ...m, [d.clave]: v }));
                    }}
                  />
                  {d.ejemplo && <p className="text-secundario text-tinta-media [overflow-wrap:anywhere]">Por ejemplo: {d.ejemplo}</p>}
                </div>
              ))}
            </section>
          )}

          <ul aria-label="Vista previa" className="flex flex-col divide-y divide-divisor rounded-tarjeta border border-divisor bg-tarjeta">
            {filas.map((f, i) => (
              <FilaVista
                key={i}
                fila={f}
                marcada={f.estado === "nuevo" && !desmarcadas.has(i)}
                completar={f.estado === "existe" && f.completar !== null && !sinCompletar.has(i)}
                onAlternar={() => alternarEn(setDesmarcadas)(i)}
                onAlternarCompletar={() => alternarEn(setSinCompletar)(i)}
                onCorregir={(c, v) => corregir(i, c, v)}
                cruda={conCorrecciones[i]!}
              />
            ))}
          </ul>

          {guardando && (
            <div className="flex flex-col gap-1.5">
              <p className="text-cuerpo font-bold">Guardando…</p>
              <div role="progressbar" aria-label="Cargando clientes" className="h-3 w-full overflow-hidden rounded-full bg-hover">
                <div className="h-full w-1/3 animate-progreso rounded-full bg-marca" />
              </div>
            </div>
          )}
          <Button tamanio="L" ancho procesando={guardando} disabled={elegidas.length === 0 && aCompletar.length === 0} onClick={() => void cargar()}>
            {error === frase("sin_conexion") ? "Reintentar" : textoBoton}
          </Button>
          <Button
            variante="outline"
            tamanio="M"
            ancho
            disabled={guardando}
            onClick={() => {
              setFuentes(null);
              setLecturas([]);
              setError(null);
            }}
          >
            Elegir otros archivos
          </Button>
        </>
      )}
    </div>
  );
}

const ESTADO = {
  nuevo: { tono: "ok", texto: "Nuevo" },
  existe: { tono: "neutro", texto: "Ya existe" },
  revisar: { tono: "alerta", texto: "Revisar" },
} as const;

function FilaVista({
  fila,
  cruda,
  marcada,
  completar,
  onAlternar,
  onAlternarCompletar,
  onCorregir,
}: {
  fila: FilaRevisada;
  cruda: FilaCruda;
  marcada: boolean;
  completar: boolean;
  onAlternar: () => void;
  onAlternarCompletar: () => void;
  onCorregir: (campo: keyof FilaCruda, valor: string) => void;
}) {
  // Si la fila llegó para corregir, los campos quedan abiertos aunque ya esté bien (no desaparecen mientras escribís).
  const [conCampos] = useState(fila.estado === "revisar" || fila.avisos.length > 0);
  const corregible = conCampos || fila.estado === "revisar" || fila.avisos.length > 0;
  const detalle = [
    fila.origen,
    fila.telefono ? fila.telefonoOriginal : "",
    [fila.direccion, fila.localidad].filter(Boolean).join(", "),
    fila.cuit ? `CUIT ${fila.cuit}` : "",
    fila.condicionIva,
    fila.email,
    fila.pagaAlquiler ? (fila.precioAlquiler !== null ? `Paga alquiler ($${fila.precioAlquiler})` : "Paga alquiler") : "",
    fila.lat !== null ? "Con ubicación" : "",
  ].filter(Boolean);
  return (
    <li className={cn("flex gap-2 py-2 pr-4 pl-2", !marcada && !completar && "bg-papel")}>
      {/* Toda la caja de 44 px es tocable, no solo el cuadradito. */}
      <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
        <input
          type="checkbox"
          checked={marcada}
          disabled={fila.estado !== "nuevo"}
          onChange={onAlternar}
          aria-label={`Cargar ${fila.nombre || fila.origen}`}
          className="size-6 accent-tinta disabled:opacity-40"
        />
      </label>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 py-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="min-w-0 text-cuerpo-l font-bold [overflow-wrap:anywhere]">{fila.nombre || "Sin nombre"}</span>
          <StatusBadge estado={ESTADO[fila.estado].tono}>{ESTADO[fila.estado].texto}</StatusBadge>
        </div>
        <p className="text-secundario text-tinta-media [overflow-wrap:anywhere]">{detalle.join(" · ")}</p>
        {[...fila.motivos, ...fila.avisos].map((m) => (
          <p key={m} className={cn("text-secundario font-bold", fila.estado === "revisar" ? "text-alerta-texto" : "text-tinta-media")}>
            {m}
          </p>
        ))}
        {fila.estado === "existe" && fila.completar && (
          <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-boton-s border border-divisor px-3 py-2">
            <input type="checkbox" checked={completar} onChange={onAlternarCompletar} className="size-6 shrink-0 accent-tinta" />
            <span className="text-cuerpo">
              <span className="font-bold">Completar los datos que faltan:</span> {fila.faltan.join(", ")}
            </span>
          </label>
        )}
        {corregible && (
          <div className="grid gap-3 pt-1 compu:grid-cols-3">
            <Campo etiqueta="Nombre" value={cruda.nombre ?? cruda.razonSocial ?? ""} onChange={(e) => onCorregir("nombre", e.target.value)} />
            <Campo etiqueta="Teléfono" type="tel" inputMode="tel" value={cruda.telefono ?? ""} onChange={(e) => onCorregir("telefono", e.target.value)} />
            <Campo etiqueta="CUIT" inputMode="numeric" value={cruda.cuit ?? ""} onChange={(e) => onCorregir("cuit", e.target.value)} />
          </div>
        )}
      </div>
    </li>
  );
}
