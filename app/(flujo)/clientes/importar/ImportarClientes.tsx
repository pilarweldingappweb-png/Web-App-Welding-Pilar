"use client";

import { useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Campo } from "@/components/ui/Campo";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/cn";
import { frase, mensajeDeError } from "@/lib/errores";
import { decodificar, filasDesdeTabla, leerCsv, paraImportar, revisarFilas, type FilaCruda, type FilaRevisada } from "@/lib/importar-clientes";
import { leerXlsx, planillaModelo } from "@/lib/planilla-clientes";
import { supabaseNavegador } from "@/lib/supabase/navegador";

const TAMANIO_MAXIMO = 5 * 1024 * 1024;
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

type Resultado = { cargados: number; existian: number };

export function ImportarClientes({ nombres, cuits }: { nombres: string[]; cuits: string[] }) {
  const router = useRouter();
  const idArchivo = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const existentes = useMemo(() => ({ nombres: new Set(nombres), cuits: new Set(cuits) }), [nombres, cuits]);
  const [archivo, setArchivo] = useState<string | null>(null);
  const [crudas, setCrudas] = useState<FilaCruda[] | null>(null);
  const [renglones, setRenglones] = useState<number[]>([]);
  const [desmarcadas, setDesmarcadas] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);

  const filas = useMemo(() => (crudas ? revisarFilas(crudas, renglones, existentes) : []), [crudas, renglones, existentes]);
  const elegidas = filas.filter((f, i) => f.estado === "nuevo" && !desmarcadas.has(i));
  const cuenta = (e: FilaRevisada["estado"]) => filas.filter((f) => f.estado === e).length;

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

  async function leer(f: File) {
    setError(null);
    setResultado(null);
    setCrudas(null);
    setDesmarcadas(new Set());
    const nombre = f.name.toLowerCase();
    if (f.size > TAMANIO_MAXIMO) return setError("El archivo pesa más de 5 MB. Dejá solo la hoja de clientes y probá de nuevo.");
    if (nombre.endsWith(".xls")) {
      return setError("Ese archivo es de un Excel viejo (.xls). Abrilo en Excel, elegí Guardar como › Libro de Excel (.xlsx) y subí ese.");
    }
    if (!nombre.endsWith(".xlsx") && !nombre.endsWith(".csv")) return setError("Subí la planilla en .xlsx o .csv.");
    setLeyendo(true);
    try {
      const datos = await f.arrayBuffer();
      const tabla = nombre.endsWith(".csv") ? leerCsv(decodificar(new Uint8Array(datos))) : await leerXlsx(datos);
      const r = filasDesdeTabla(tabla);
      if (!r) return setError("No encontramos la columna «Nombre». Usá la planilla modelo o poné «Nombre» en la primera fila.");
      if (r.filas.length === 0) return setError("La planilla no tiene clientes cargados.");
      if (r.filas.length > 2000) return setError("Son más de 2000 filas. Partila en dos planillas.");
      setArchivo(f.name);
      setCrudas(r.filas);
      setRenglones(r.renglones);
    } catch {
      setError("No pudimos leer el archivo. Fijate que sea la planilla en .xlsx o .csv.");
    } finally {
      setLeyendo(false);
      if (entrada.current) entrada.current.value = "";
    }
  }

  function corregir(i: number, campo: keyof FilaCruda, valor: string) {
    setCrudas((c) => (c ? c.map((f, j) => (j === i ? { ...f, [campo]: valor } : f)) : c));
  }

  function alternar(i: number) {
    setDesmarcadas((d) => {
      const n = new Set(d);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  }

  async function cargar() {
    if (elegidas.length === 0) return;
    setError(null);
    setGuardando(true);
    try {
      const { data, error: e } = await supabaseNavegador().rpc("importar_clientes", { p_filas: paraImportar(elegidas) });
      if (e) throw e;
      const r = z.object({ cargados: z.number(), existian: z.number() }).parse(data);
      // Los que la vista previa ya marcó como repetidos también "ya existían".
      setResultado({ cargados: r.cargados, existian: r.existian + cuenta("existe") });
      setCrudas(null);
      router.refresh();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  }

  if (resultado) {
    return (
      <div className="flex flex-col gap-5">
        <div role="status">
          <AlertRow
            tono="ok"
            titulo={`Se ${resultado.cargados === 1 ? "cargó 1 cliente" : `cargaron ${resultado.cargados} clientes`}.${resultado.existian ? ` ${resultado.existian === 1 ? "1 ya existía" : `${resultado.existian} ya existían`}.` : ""}`}
          />
        </div>
        <ButtonLink href="/clientes" tamanio="L" ancho>
          Ver los clientes
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {error && (
        <div role="alert">
          <AlertRow tono="peligro" titulo={error} />
        </div>
      )}

      {!crudas && (
        <>
          <ol className="flex list-decimal flex-col gap-1.5 pl-6 text-cuerpo-l">
            <li>Bajá la planilla modelo y completala en Excel o en Google Sheets.</li>
            <li>Subila acá. Antes de guardar vas a ver qué clientes se cargan.</li>
          </ol>
          <Button variante="outline" tamanio="L" ancho icono={<Download aria-hidden />} onClick={() => void bajarModelo()}>
            Bajar planilla modelo
          </Button>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={idArchivo}
              className={cn(
                "cursor-pointer",
                "inline-flex min-h-15 w-full items-center justify-center gap-2.5 rounded-boton-l bg-tinta px-6 py-3 text-boton-l font-bold text-tarjeta hover:bg-tinta-media",
                leyendo && "opacity-55",
              )}
            >
              <Upload aria-hidden className="size-6" />
              {leyendo ? "Leyendo la planilla…" : "Subir la planilla"}
            </label>
            <input
              ref={entrada}
              id={idArchivo}
              type="file"
              accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              className="sr-only"
              disabled={leyendo}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void leer(f);
              }}
            />
            <p className="text-secundario text-tinta-media">En .xlsx o .csv. Sirve cualquier orden de columnas: lo único obligatorio es «Nombre».</p>
          </div>
        </>
      )}

      {crudas && (
        <>
          <div className="flex flex-col gap-1">
            <p className="flex items-center gap-2 text-cuerpo font-bold">
              <FileSpreadsheet aria-hidden className="size-5 shrink-0" />
              <span className="[overflow-wrap:anywhere]">{archivo}</span>
            </p>
            <p className="text-cuerpo text-tinta-media" role="status">
              {plural(cuenta("nuevo"), "nuevo", "nuevos")} · {plural(cuenta("existe"), "ya existe", "ya existen")} · {plural(cuenta("revisar"), "para revisar", "para revisar")}
            </p>
          </div>

          <ul aria-label="Vista previa" className="flex flex-col divide-y divide-divisor rounded-tarjeta border-[1.5px] border-borde bg-tarjeta">
            {filas.map((f, i) => (
              <FilaVista
                key={i}
                fila={f}
                marcada={f.estado === "nuevo" && !desmarcadas.has(i)}
                onAlternar={() => alternar(i)}
                onCorregir={(c, v) => corregir(i, c, v)}
                cruda={crudas[i]!}
              />
            ))}
          </ul>

          {guardando && (
            <div className="flex flex-col gap-1.5">
              <p className="text-cuerpo font-bold">Cargando {plural(elegidas.length, "cliente", "clientes")}…</p>
              <div role="progressbar" aria-label="Cargando clientes" className="h-3 w-full overflow-hidden rounded-full bg-hover">
                <div className="h-full w-1/3 animate-progreso rounded-full bg-marca" />
              </div>
            </div>
          )}
          <Button tamanio="L" ancho procesando={guardando} disabled={elegidas.length === 0} onClick={() => void cargar()}>
            {error === frase("sin_conexion") ? "Reintentar" : elegidas.length === 0 ? "No hay clientes para cargar" : `Cargar ${plural(elegidas.length, "cliente", "clientes")}`}
          </Button>
          <Button
            variante="outline"
            tamanio="M"
            ancho
            disabled={guardando}
            onClick={() => {
              setCrudas(null);
              setError(null);
            }}
          >
            Elegir otro archivo
          </Button>
        </>
      )}
    </div>
  );
}

const ESTADO = {
  nuevo: { tono: "ok", texto: "Nuevo" },
  existe: { tono: "neutro", texto: "Ya existe (se saltea)" },
  revisar: { tono: "alerta", texto: "Revisar" },
} as const;

function FilaVista({
  fila,
  cruda,
  marcada,
  onAlternar,
  onCorregir,
}: {
  fila: FilaRevisada;
  cruda: FilaCruda;
  marcada: boolean;
  onAlternar: () => void;
  onCorregir: (campo: keyof FilaCruda, valor: string) => void;
}) {
  // Si la fila llegó para corregir, los campos quedan abiertos aunque ya esté bien (no desaparecen mientras escribís).
  const [conCampos] = useState(fila.estado === "revisar" || fila.avisos.length > 0);
  const corregible = conCampos || fila.estado === "revisar" || fila.avisos.length > 0;
  return (
    <li className={cn("flex gap-2 py-2 pr-4 pl-2", !marcada && "bg-papel")}>
      {/* Toda la caja de 44 px es tocable, no solo el cuadradito. */}
      <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
        <input
          type="checkbox"
          checked={marcada}
          disabled={fila.estado !== "nuevo"}
          onChange={onAlternar}
          aria-label={`Cargar ${fila.nombre || `el renglón ${fila.renglon}`}`}
          className="size-6 accent-tinta disabled:opacity-40"
        />
      </label>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 py-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="min-w-0 text-cuerpo-l font-bold [overflow-wrap:anywhere]">{fila.nombre || "Sin nombre"}</span>
          <StatusBadge estado={ESTADO[fila.estado].tono}>{ESTADO[fila.estado].texto}</StatusBadge>
        </div>
        <p className="text-secundario text-tinta-media [overflow-wrap:anywhere]">
          Renglón {fila.renglon}
          {fila.telefono ? ` · ${fila.telefonoOriginal}` : ""}
          {fila.direccion ? ` · ${fila.direccion}` : ""}
          {fila.cuit ? ` · CUIT ${fila.cuit}` : ""}
          {fila.pagaAlquiler ? " · Paga alquiler" : ""}
        </p>
        {[...fila.motivos, ...fila.avisos].map((m) => (
          <p key={m} className={cn("text-secundario font-bold", fila.estado === "revisar" ? "text-alerta-texto" : "text-tinta-media")}>
            {m}
          </p>
        ))}
        {corregible && (
          <div className="grid gap-3 pt-1 compu:grid-cols-3">
            <Campo etiqueta="Nombre" value={cruda.nombre ?? ""} onChange={(e) => onCorregir("nombre", e.target.value)} />
            <Campo etiqueta="Teléfono" type="tel" inputMode="tel" value={cruda.telefono ?? ""} onChange={(e) => onCorregir("telefono", e.target.value)} />
            <Campo etiqueta="CUIT" inputMode="numeric" value={cruda.cuit ?? ""} onChange={(e) => onCorregir("cuit", e.target.value)} />
          </div>
        )}
      </div>
    </li>
  );
}
