"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText } from "lucide-react";
import { AlertRow } from "@/components/ui/AlertRow";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListGroup, ListRow } from "@/components/ui/ListRow";
import { SearchInput } from "@/components/ui/SearchInput";
import { Skeleton } from "@/components/ui/Skeleton";
import { borrarCompartido, comoArchivo, leerCompartidos, type Compartido } from "@/lib/compartidos";
import { FormFactura } from "../../clientes/[id]/factura/FormFactura";

export type ClienteFactura = { id: string; nombre: string; direccion: string | null };

type Props = { clientes: ClienteFactura[]; hoy: string; sinArchivo: boolean };

const TAMANIO_MAXIMO = 10 * 1024 * 1024; // §7: archivos de hasta 10 MB

/** Sin tildes ni mayúsculas, para buscar "garcia" y encontrar "García". */
const simple = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/**
 * Factura compartida desde otra app: el archivo ya viene adjunto; falta elegir el cliente
 * y completar número, fecha e importe. Si llegaron varios, se cargan de a uno.
 */
export function CargarCompartida({ clientes, hoy, sinArchivo }: Props) {
  const router = useRouter();
  const [lista, setLista] = useState<Compartido[] | null>(null);
  const [errorLectura, setErrorLectura] = useState(false);
  const [cliente, setCliente] = useState<ClienteFactura | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [descartando, setDescartando] = useState(false);

  const recargar = useCallback(async () => {
    try {
      setLista(await leerCompartidos());
    } catch {
      setErrorLectura(true);
      setLista([]);
    }
  }, []);

  useEffect(() => {
    let vivo = true;
    leerCompartidos()
      .then((l) => {
        if (!vivo) return;
        // PDF (las facturas de ARCA): a "Subir facturas en PDF", que las lee y encuentra el cliente sola (Rubén, 21/12).
        // Las fotos siguen acá, de a una.
        if (l.some((c) => c.tipo === "application/pdf")) {
          router.replace("/facturas/pdf?compartidos=1");
          return;
        }
        setLista(l);
      })
      .catch(() => {
        if (!vivo) return;
        setErrorLectura(true);
        setLista([]);
      });
    return () => {
      vivo = false;
    };
  }, [router]);

  const actual = lista?.[0] ?? null;
  const archivo = useMemo(() => (actual ? comoArchivo(actual) : null), [actual]);
  const filtrados = useMemo(() => {
    const t = simple(busqueda.trim());
    const todos = t ? clientes.filter((c) => simple(`${c.nombre} ${c.direccion ?? ""}`).includes(t)) : clientes;
    return todos.slice(0, 30);
  }, [busqueda, clientes]);

  async function guardada(clienteId: string) {
    if (actual) await borrarCompartido(actual.id);
    const quedan = (lista?.length ?? 1) - 1;
    if (quedan > 0) {
      // La siguiente factura puede ser de otro cliente: se vuelve a elegir.
      setCliente(null);
      setBusqueda("");
      await recargar();
      window.scrollTo(0, 0);
      return;
    }
    router.replace(`/clientes/${clienteId}?ver=cuenta`);
    router.refresh();
  }

  async function descartar() {
    if (actual) await borrarCompartido(actual.id);
    setDescartando(false);
    setCliente(null);
    await recargar();
  }

  if (lista === null) return <Skeleton className="h-96 w-full" />;

  if (!actual) {
    if (sinArchivo || errorLectura) {
      return (
        <div role="alert">
          <AlertRow
            tono="peligro"
            titulo="No llegó el archivo."
            bajada="Volvé a compartirlo desde la app de facturas. Si sigue sin llegar, cargalo desde la cuenta del cliente con «Elegir PDF»."
          />
        </div>
      );
    }
    return (
      <EmptyState
        icono={<FileText />}
        titulo="No hay facturas para cargar"
        bajada="Compartí el PDF desde la app de facturas, o entrá al cliente y tocá «Cargar factura»."
        accion={
          <ButtonLink href="/clientes" variante="outline" tamanio="M">
            Ir a clientes
          </ButtonLink>
        }
      />
    );
  }

  const muyGrande = actual.datos.size > TAMANIO_MAXIMO;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3 rounded-tarjeta border border-divisor bg-tarjeta p-3">
        <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-icono bg-hover [&_svg]:size-6">
          <FileText />
        </span>
        <div className="min-w-0 flex-1">
          {lista.length > 1 && <p className="text-secundario font-bold text-tinta-media">Archivo 1 de {lista.length}</p>}
          <p className="text-cuerpo font-bold [overflow-wrap:anywhere]">{actual.nombre}</p>
        </div>
      </div>

      {muyGrande ? (
        <div role="alert">
          <AlertRow tono="peligro" titulo="El archivo pesa más de 10 MB." bajada="Descartalo y compartí uno más liviano." />
        </div>
      ) : !cliente ? (
        <section aria-labelledby="titulo-cliente" className="flex flex-col gap-3">
          <h2 id="titulo-cliente" className="text-h2">
            ¿De qué cliente es?
          </h2>
          <SearchInput etiqueta="Buscar cliente por nombre o dirección" placeholder="Nombre o dirección" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          {filtrados.length ? (
            <ListGroup>
              {filtrados.map((c) => (
                <ListRow key={c.id} titulo={c.nombre} bajada={c.direccion ?? undefined} onClick={() => setCliente(c)} />
              ))}
            </ListGroup>
          ) : (
            <p className="text-cuerpo text-tinta-media">No hay ningún cliente con ese nombre.</p>
          )}
        </section>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 text-cuerpo-l">
              Cliente: <strong className="[overflow-wrap:anywhere]">{cliente.nombre}</strong>
            </p>
            <Button variante="outline" tamanio="M" onClick={() => setCliente(null)}>
              Cambiar
            </Button>
          </div>
          <FormFactura
            key={`${actual.id}-${cliente.id}`}
            clienteId={cliente.id}
            hoy={hoy}
            periodo=""
            importe={null}
            archivoInicial={archivo}
            onGuardada={() => void guardada(cliente.id)}
          />
        </>
      )}

      <button
        type="button"
        onClick={() => setDescartando(true)}
        className="inline-flex min-h-12 items-center self-start text-cuerpo font-bold underline underline-offset-4"
      >
        No es una factura: descartar este archivo
      </button>

      <ConfirmDialog
        abierto={descartando}
        titulo="¿Descartar este archivo?"
        mensaje="No se carga como factura y se borra de este celular."
        textoConfirmar="Descartar"
        onConfirmar={() => void descartar()}
        onCancelar={() => setDescartando(false)}
      />
    </div>
  );
}
