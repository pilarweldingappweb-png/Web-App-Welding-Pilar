"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, CircleCheck, Copy, FileText, FileUp, TriangleAlert } from "lucide-react";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Selector } from "@/components/ui/Selector";
import { RowGroup, StatusRow, type TonoFila } from "@/components/ui/StatusRow";
import { Money } from "@/components/ui/Texto";
import { subirArchivo } from "@/lib/archivos";
import { borrarCompartido, comoArchivo, leerCompartidos } from "@/lib/compartidos";
import { codigoDeError, mensajeDeError } from "@/lib/errores";
import { soloNumeros, type FacturaLeida } from "@/lib/factura-arca";
import { leerFacturaArchivo } from "@/lib/pdfjs-navegador";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export type ClienteConCuit = { id: string; nombre: string; cuit: string | null };

type Estado = "leyendo" | "lista" | "sin-cliente" | "no-leida" | "nota-credito" | "repetida" | "guardando" | "guardada" | "error";
type Item = { id: string; archivo: File; estado: Estado; datos: FacturaLeida | null; clienteId: string | null; error?: string; /** Si vino de "Compartir" (WhatsApp): su id en el celu. */ compartido?: number };

const TAMANIO_MAXIMO = 10 * 1024 * 1024; // §7: archivos de hasta 10 MB
const dma = (iso: string) => iso.split("-").reverse().join("/");
const nuevoId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()));

/** Las que se van a guardar: leídas, con cliente y sin repetir. */
const paraGuardar = (items: Item[]) => items.filter((i) => i.estado === "lista" && i.clienteId && i.datos);

export function SubirFacturas({ clientes, volver, compartidos = false }: { clientes: ClienteConCuit[]; volver: string; compartidos?: boolean }) {
  const router = useRouter();
  const entrada = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [guardadas, setGuardadas] = useState<number | null>(null);
  const porCuit = new Map(clientes.flatMap((c) => (c.cuit ? [[soloNumeros(c.cuit), c] as const] : [])));
  const nombreDe = (id: string | null) => clientes.find((c) => c.id === id)?.nombre ?? null;

  const cambiar = (id: string, cambio: Partial<Item>) => setItems((l) => l.map((i) => (i.id === id ? { ...i, ...cambio } : i)));

  /** Marca las repetidas: dos veces en esta lista, o ya cargadas antes en la cuenta del cliente. */
  async function revisarRepetidas(lista: Item[]): Promise<Item[]> {
    const conDatos = lista.filter((i) => i.datos && i.clienteId && (i.estado === "lista" || i.estado === "repetida"));
    const numeros = [...new Set(conDatos.map((i) => i.datos!.numero))];
    let yaCargadas = new Set<string>();
    if (numeros.length) {
      const { data } = await supabaseNavegador().from("facturas").select("cliente_id, numero").in("numero", numeros);
      yaCargadas = new Set((data ?? []).map((f) => `${f.cliente_id}|${f.numero}`));
    }
    const vistas = new Set<string>();
    return lista.map((i) => {
      if (!i.datos || !i.clienteId || (i.estado !== "lista" && i.estado !== "repetida")) return i;
      const clave = `${i.clienteId}|${i.datos.numero}`;
      const repetida = yaCargadas.has(clave) || vistas.has(clave);
      vistas.add(clave);
      return { ...i, estado: repetida ? "repetida" : "lista", error: yaCargadas.has(clave) ? "Ya estaba cargada" : repetida ? "Está dos veces en la lista" : undefined };
    });
  }

  /** Ya no hace falta guardarlo en el celu. */
  const soltar = (i: Item) => {
    if (i.compartido !== undefined) void borrarCompartido(i.compartido).catch(() => undefined);
  };

  function elegir(lista: FileList | null) {
    const archivos = [...(lista ?? [])];
    if (entrada.current) entrada.current.value = "";
    void agregar(archivos.map((archivo) => ({ archivo })));
  }

  async function agregar(archivos: { archivo: File; compartido?: number }[]) {
    if (!archivos.length) return;
    setGuardadas(null);
    const nuevos: Item[] = archivos.map(({ archivo, compartido }) => ({ id: nuevoId(), archivo, estado: "leyendo", datos: null, clienteId: null, compartido }));
    setItems((l) => [...l, ...nuevos]);
    const leidos = await Promise.all(
      nuevos.map(async (it): Promise<Item> => {
        if (it.archivo.size > TAMANIO_MAXIMO) return { ...it, estado: "no-leida", error: "Pesa más de 10 MB" };
        const datos = await leerFacturaArchivo(it.archivo);
        if (!datos) return { ...it, estado: "no-leida", error: "Cargala a mano desde la cuenta del cliente" };
        if (datos.tipo.startsWith("NOTA DE CRÉDITO")) return { ...it, datos, estado: "nota-credito", error: "Es una nota de crédito: no se carga como factura" };
        const cliente = datos.cuit ? porCuit.get(datos.cuit) : undefined;
        return { ...it, datos, clienteId: cliente?.id ?? null, estado: cliente ? "lista" : "sin-cliente" };
      }),
    );
    const todos = await new Promise<Item[]>((r) =>
      setItems((l) => {
        const actual = l.map((i) => leidos.find((x) => x.id === i.id) ?? i);
        r(actual);
        return actual;
      }),
    );
    const revisados = await revisarRepetidas(todos);
    setItems(revisados);
  }

  // PDF compartidos desde WhatsApp u otra app (app instalada en Android): entran solos a la lista.
  useEffect(() => {
    if (!compartidos) return;
    void leerCompartidos()
      .then((l) => {
        const pdfs = l.filter((c) => c.tipo === "application/pdf");
        if (pdfs.length) void agregar(pdfs.map((c) => ({ archivo: comoArchivo(c), compartido: c.id })));
      })
      .catch(() => undefined);
    // Solo al abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function elegirCliente(id: string, clienteId: string) {
    const lista = items.map((i) => (i.id === id ? { ...i, clienteId: clienteId || null, estado: (clienteId ? "lista" : "sin-cliente") as Estado, error: undefined } : i));
    setItems(await revisarRepetidas(lista));
  }

  async function guardarTodas() {
    setGuardando(true);
    let hechas = 0;
    for (const it of paraGuardar(items)) {
      const d = it.datos!;
      cambiar(it.id, { estado: "guardando" });
      try {
        const ruta = await subirArchivo("facturas", it.clienteId!, it.archivo);
        const { error } = await supabaseNavegador().from("facturas").insert({
          cliente_id: it.clienteId!,
          numero: d.numero,
          fecha: d.fecha,
          vencimiento: d.vencimiento,
          importe: d.importe,
          periodo: d.periodo,
          archivo_path: ruta,
          notas: null,
        });
        if (error) {
          if (codigoDeError(error) === "duplicado") {
            soltar(it);
            cambiar(it.id, { estado: "repetida", error: "Ya estaba cargada" });
            continue;
          }
          throw error;
        }
        hechas++;
        soltar(it);
        cambiar(it.id, { estado: "guardada", error: undefined });
      } catch (e) {
        cambiar(it.id, { estado: "error", error: mensajeDeError(e) });
      }
    }
    setGuardando(false);
    setGuardadas(hechas);
    router.refresh();
  }

  const listas = paraGuardar(items);
  const total = listas.reduce((a, i) => a + i.datos!.importe, 0);
  const leyendo = items.some((i) => i.estado === "leyendo");
  const conError = items.some((i) => i.estado === "error");

  return (
    <div className="flex flex-col gap-5 compu:max-w-[56rem]">
      <input ref={entrada} type="file" accept="application/pdf,.pdf" multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => void elegir(e.target.files)} />

      {guardadas !== null && (
        <div role="status" className="flex flex-col gap-3">
          <AlertRow
            tono={conError ? "alerta" : "ok"}
            titulo={guardadas === 1 ? "Listo: 1 factura cargada." : `Listo: ${guardadas} facturas cargadas.`}
            bajada={conError ? "Las que tienen error no se guardaron: probá de nuevo o cargalas a mano." : "Ya suman a la cuenta de cada cliente."}
          />
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/cobros?ver=deben" tamanio="L" className="flex-[1_1_12rem]">
              Ver lo que te deben
            </ButtonLink>
            <Button variante="outline" tamanio="L" className="flex-[1_1_12rem]" onClick={() => { setItems([]); setGuardadas(null); entrada.current?.click(); }}>
              Subir más facturas
            </Button>
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <Button tamanio="L" ancho icono={<FileUp aria-hidden />} onClick={() => entrada.current?.click()}>
          Elegir PDF de facturas
        </Button>
      ) : (
        <>
          <RowGroup etiqueta="Facturas elegidas">
            {items.map((i) => (
              <div role="listitem" key={i.id}>
                <Fila item={i} nombre={nombreDe(i.clienteId)} />
                {(i.estado === "sin-cliente" || (i.estado === "lista" && i.datos && !i.datos.cuit)) && guardadas === null && (
                  <div className="bg-tarjeta px-5 pb-3">
                    <Selector
                      etiqueta={`¿De qué cliente es${i.datos?.nombreCliente ? ` «${i.datos.nombreCliente}»` : ""}?`}
                      value={i.clienteId ?? ""}
                      onChange={(e) => void elegirCliente(i.id, e.target.value)}
                      opciones={[{ valor: "", texto: "Elegí el cliente" }, ...clientes.map((c) => ({ valor: c.id, texto: c.nombre }))]}
                    />
                  </div>
                )}
                {guardadas === null && !guardando && i.estado !== "leyendo" && (
                  <div className="bg-tarjeta px-5 pb-2">
                    <button type="button" onClick={() => {
                        soltar(i);
                        setItems((l) => l.filter((x) => x.id !== i.id));
                      }} className="inline-flex min-h-11 items-center text-secundario font-bold underline underline-offset-4">
                      Quitar de la lista
                    </button>
                  </div>
                )}
              </div>
            ))}
          </RowGroup>

          {guardadas === null && (
            <>
              <Button variante="outline" tamanio="M" icono={<FileUp aria-hidden />} onClick={() => entrada.current?.click()} disabled={guardando} className="self-start">
                Sumar más PDF
              </Button>
              <div className="flex flex-col gap-3 rounded-tarjeta border border-divisor bg-tarjeta p-4">
                <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-cuerpo-l">
                  <span className="font-bold">{leyendo ? "Leyendo las facturas…" : listas.length === 1 ? "1 factura para cargar" : `${listas.length} facturas para cargar`}</span>
                  <Money monto={total} tamanio="fila" />
                </p>
                <Button tamanio="L" ancho procesando={guardando} disabled={leyendo || listas.length === 0} onClick={() => void guardarTodas()}>
                  {listas.length === 1 ? "Guardar 1 factura" : `Guardar ${listas.length} facturas`}
                </Button>
              </div>
            </>
          )}
          {guardadas !== null && (
            <ButtonLink href={volver} variante="outline" tamanio="M" className="self-start">
              Volver
            </ButtonLink>
          )}
        </>
      )}
    </div>
  );
}

const PRESENTACION: Record<Estado, { tono: TonoFila; texto: string; icono: ReactNode }> = {
  leyendo: { tono: "neutro", texto: "Leyendo…", icono: <FileText /> },
  lista: { tono: "ok", texto: "Lista para cargar", icono: <CircleCheck /> },
  "sin-cliente": { tono: "alerta", texto: "No encontramos el cliente", icono: <TriangleAlert /> },
  "no-leida": { tono: "peligro", texto: "No se pudo leer", icono: <CircleAlert /> },
  "nota-credito": { tono: "neutro", texto: "No se carga", icono: <FileText /> },
  repetida: { tono: "neutro", texto: "No se carga", icono: <Copy /> },
  guardando: { tono: "neutro", texto: "Guardando…", icono: <FileText /> },
  guardada: { tono: "ok", texto: "Cargada", icono: <CircleCheck /> },
  error: { tono: "peligro", texto: "No se guardó", icono: <CircleAlert /> },
};

function Fila({ item, nombre }: { item: Item; nombre: string | null }) {
  const p = PRESENTACION[item.estado];
  const d = item.datos;
  const titulo = nombre ?? d?.nombreCliente ?? item.archivo.name;
  const comprobante = d ? `${d.tipo === "FACTURA" ? "Factura" : d.tipo.charAt(0) + d.tipo.slice(1).toLowerCase()}${d.letra ? ` ${d.letra}` : ""} ${d.numero} · ${dma(d.fecha)}` : item.archivo.name;
  const detalle = item.estado === "sin-cliente" && d?.cuit ? `${p.texto} (CUIT ${d.cuit})` : item.error ? `${p.texto}: ${item.error.charAt(0).toLowerCase()}${item.error.slice(1)}` : p.texto;
  return (
    <StatusRow
      tono={p.tono}
      icono={p.icono}
      titulo={<span className="[overflow-wrap:anywhere]">{titulo}</span>}
      bajada={
        <>
          <span className="block [overflow-wrap:anywhere]">{comprobante}</span>
          <span className="block font-bold">{detalle}</span>
        </>
      }
      extra={d ? <Money monto={d.importe} tamanio="fila" /> : undefined}
    />
  );
}
