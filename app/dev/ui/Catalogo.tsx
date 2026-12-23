"use client";

import { BotonesTubo } from "@/components/features/escaneo/BotonesTubo";
import { useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Banknote,
  CircleAlert,
  Route,
  TriangleAlert,
  ArrowRightToLine,
  Camera,
  Download,
  FileText,
  Flag,
  MessageCircle,
  Navigation,
  Phone,
  Plus,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { ActionBar } from "@/components/ui/ActionBar";
import { ClientAvatar } from "@/components/ui/ClientAvatar";
import { ProgressSteps } from "@/components/ui/ProgressSteps";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { StatStrip } from "@/components/ui/StatStrip";
import { StatusRow, RowGroup } from "@/components/ui/StatusRow";
import { StatusText } from "@/components/ui/StatusText";
import { StepChecklist } from "@/components/ui/StepChecklist";
import { SummaryTabs } from "@/components/ui/SummaryTabs";
import { EncabezadoCelu } from "@/components/layout/EncabezadoCelu";
import {
  AlertRow,
  BackLink,
  BottomSheet,
  Button,
  Card,
  CardDark,
  ConfirmDialog,
  DateText,
  DaysBar,
  EmptyState,
  FileUpload,
  LinkText,
  LinkTextButton,
  ListGroup,
  ListRow,
  MapView,
  Money,
  NumberKeypad,
  PhStamp,
  PinDots,
  PlazoBar,
  RondaSteps,
  SearchInput,
  SegmentedTabs,
  SignaturePad,
  Skeleton,
  SkeletonLista,
  StatTile,
  StatusBadge,
  Timeline,
  TubeCode,
  TuboDibujo,
  useToast,
  type SignaturePadHandle,
} from "@/components/ui";
import { fechaLarga } from "@/lib/fechas";

// Fecha fija para que el catálogo se vea siempre igual: jueves 10/12/2026, 09:42.
const HOY = new Date("2026-12-10T12:42:00Z");
const dia = (iso: string) => new Date(`${iso}T15:00:00Z`);

const SECCIONES = [
  ["marca", "Marca"],
  ["colores", "Colores"],
  ["tipografia", "Tipografía"],
  ["botones", "Botones y links"],
  ["tarjetas", "Tarjetas y cifras"],
  ["estados", "Estados y avisos"],
  ["filas", "Filas y listas"],
  ["tubo", "Tubo"],
  ["alquiler", "Alquiler"],
  ["entradas", "Entradas"],
  ["firma", "Firma y archivos"],
  ["superpuestos", "Hojas, diálogos y toasts"],
  ["carga", "Vacío y carga"],
  ["mapa", "Mapa"],
] as const;

function Seccion({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className="flex scroll-mt-6 flex-col gap-4">
      <h2 id={`${id}-titulo`} className="border-t-[1.5px] border-borde pt-6 text-h2">
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function Sub({ children }: { children: ReactNode }) {
  return <h3 className="text-secundario font-bold tracking-normal text-tinta-suave uppercase">{children}</h3>;
}

/** Grilla que en celu apila y en compu reparte en columnas. */
function Grilla({ children, min = "18rem" }: { children: ReactNode; min?: string }) {
  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${min}), 1fr))` }}>
      {children}
    </div>
  );
}

const COLORES: Array<[string, string, string]> = [
  ["papel", "#F2EDE3", "bg-papel"],
  ["tarjeta", "#FFFDF8", "bg-tarjeta"],
  ["tinta", "#1B1D1A", "bg-tinta"],
  ["marca-oscuro", "#0F3D66", "bg-marca-oscuro"],
  ["marca", "#0A6FB8", "bg-marca"],
  ["chispa", "#F8B030", "bg-chispa"],
  ["tinta-suave", "#5B5A52", "bg-tinta-suave"],
  ["tinta-media", "#3D3C36", "bg-tinta-media"],
  ["borde", "#D9D1C1", "bg-borde"],
  ["divisor", "#E6DFD0", "bg-divisor"],
  ["hover", "#EFE8DA", "bg-hover"],
  ["accion", "#BE400C", "bg-accion"],
  ["accion-hover", "#A8380A", "bg-accion-hover"],
  ["accion-sombra", "#8A2E08", "bg-accion-sombra"],
  ["accion-oscuro", "#E8590C", "bg-accion-oscuro"],
  ["ok", "#2E6B45", "bg-ok"],
  ["ok-bg", "#E3EEE6", "bg-ok-bg"],
  ["alerta", "#A87300", "bg-alerta"],
  ["alerta-bg", "#F6E3B4", "bg-alerta-bg"],
  ["peligro", "#B42318", "bg-peligro"],
  ["peligro-bg", "#FBE4E1", "bg-peligro-bg"],
  ["info", "#2C5A80", "bg-info"],
  ["info-bg", "#DDE8F1", "bg-info-bg"],
  ["retiro", "#4B3F7A", "bg-retiro"],
  ["retiro-bg", "#E7E2F0", "bg-retiro-bg"],
  ["mapa", "#E4DED0", "bg-mapa"],
];

const TIMELINE = [
  {
    id: "1",
    titulo: "Entregado a Herrería López",
    detalle: "Hoy 09:42 · firmó Juan López",
    accion: (
      <LinkText href="#mapa" tono="accion">
        Ver en el mapa
      </LinkText>
    ),
  },
  { id: "2", titulo: "Volvió lleno de la recarga", detalle: "2 dic · Planta Recargas del Oeste" },
  { id: "3", titulo: "Llevado a recargar", detalle: "28 nov · tanda de 12 tubos" },
  { id: "4", titulo: "Retirado vacío de GLO Industrial", detalle: "27 nov · estuvo 22 días" },
];

export function Catalogo() {
  const { mostrar } = useToast();
  const [pestania, setPestania] = useState<"todos" | "semana">("todos");
  const [pestaniaCliente, setPestaniaCliente] = useState<"tubos" | "cuenta">("tubos");
  const [pin, setPin] = useState("");
  const [hoja, setHoja] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const firmaRef = useRef<SignaturePadHandle>(null);
  const [firmado, setFirmado] = useState(false);

  return (
    <div className="flex flex-col gap-6 pb-6">
      <div className="compu:hidden">
        <EncabezadoCelu />
      </div>

      <header className="flex flex-col gap-1.5">
        <p className="text-secundario text-tinta-suave">{fechaLarga(HOY)}</p>
        <h1 className="text-display compu:text-h1-compu">Componentes</h1>
        <p className="text-cuerpo text-tinta-media">
          Sistema de diseño de Welding Pilar (§5). Probalo a 320, 390, 1024 y 1440 px.
        </p>
      </header>

      <nav aria-label="Secciones del catálogo" className="flex flex-wrap gap-2">
        {SECCIONES.map(([id, texto]) => (
          <a
            key={id}
            href={`#${id}`}
            className="flex min-h-12 items-center rounded-full border border-divisor bg-tarjeta px-3.5 text-secundario font-bold hover:bg-hover"
          >
            {texto}
          </a>
        ))}
      </nav>

      <Seccion id="marca" titulo="Marca">
        <Grilla>
          <div className="superficie-oscura flex min-h-28 items-center justify-center rounded-tarjeta bg-marca-oscuro p-5">
            {/* eslint-disable-next-line @next/next/no-img-element -- muestra estática de la marca */}
            <img src="/marca/logo-welding-pilar-fondo-oscuro.png" alt="Logo sobre fondo oscuro" className="h-14 w-auto" />
          </div>
          <div className="flex min-h-28 items-center justify-center rounded-tarjeta border border-divisor bg-tarjeta p-5">
            {/* eslint-disable-next-line @next/next/no-img-element -- muestra estática de la marca */}
            <img src="/marca/logo-welding-pilar-fondo-claro.png" alt="Logo sobre fondo claro" className="h-14 w-auto" />
          </div>
        </Grilla>
        <p className="text-secundario text-tinta-suave">
          El logo original va solo sobre azul marino o tinta. Sobre crema o blanco va la versión para fondo claro.
        </p>
      </Seccion>

      <Seccion id="colores" titulo="Colores">
        <Grilla min="9rem">
          {COLORES.map(([nombre, hex, clase]) => (
            <div key={nombre} className="overflow-hidden rounded-boton-m border border-divisor bg-tarjeta">
              <div className={`h-14 ${clase}`} />
              <div className="px-3 py-2">
                <p className="text-secundario font-bold">{nombre}</p>
                <p className="codigo text-minimo text-tinta-suave">{hex}</p>
              </div>
            </div>
          ))}
        </Grilla>
      </Seccion>

      <Seccion id="tipografia" titulo="Tipografía">
        <Card className="flex flex-col gap-3">
          <p className="text-display font-extrabold tracking-titulo">Buen día, Rubén.</p>
          <p className="text-h1-compu font-extrabold tracking-titulo">Título de compu</p>
          <p className="text-h2 font-extrabold tracking-titulo">Título de sección</p>
          <p className="text-display-cliente font-extrabold tracking-titulo">Cervecería Sur</p>
          <p className="cifra text-monto-hero">$139.160</p>
          <p className="cifra text-monto">$29.120</p>
          <p className="cifra text-cifra">12</p>
          <p className="text-cuerpo-l font-bold">Cuerpo grande: filas importantes</p>
          <p className="text-cuerpo">Cuerpo: texto común de la app, en castellano con voseo.</p>
          <p className="text-secundario text-tinta-suave">Secundario: bajadas y detalles.</p>
          <p className="text-minimo text-tinta-suave">Mínimo (14 px): etiquetas de menú y leyendas.</p>
          <p className="text-cuerpo-l">
            Código: <TubeCode>P1130291WP</TubeCode> · Remito <TubeCode>N° 000318</TubeCode> · cero tachado{" "}
            <TubeCode>0O</TubeCode>
          </p>
        </Card>
      </Seccion>

      <Seccion id="botones" titulo="Botones y links">
        <Sub>Tamaños de la variante principal</Sub>
        <div className="flex flex-col gap-3">
          <Button tamanio="L" ancho icono={<ScanLine aria-hidden />}>
            Escanear un tubo (L · 60 px)
          </Button>
          <div className="flex flex-wrap gap-3">
            <Button tamanio="M">Guardar (M · 52 px)</Button>
            <Button tamanio="S">Confirmar (S · 44 px)</Button>
          </div>
        </div>
        <Sub>Registrar un tubo (Inicio)</Sub>
        <BotonesTubo />
        <Sub>Variantes</Sub>
        <div className="flex flex-wrap gap-3">
          <Button variante="dark" icono={<Navigation aria-hidden />}>
            Arrancar con Google Maps
          </Button>
          <Button variante="outline" icono={<Camera aria-hidden />}>
            Fotografiar certificado
          </Button>
          <Button variante="primary" iconoFinal={<ArrowRight aria-hidden />}>
            Seguir
          </Button>
        </div>
        <Sub>Estados</Sub>
        <div className="flex flex-wrap gap-3">
          <Button disabled>Deshabilitado</Button>
          <Button procesando>Guardando</Button>
          <Button
            variante="dark"
            procesando={procesando}
            onClick={() => {
              setProcesando(true);
              setTimeout(() => setProcesando(false), 1500);
            }}
          >
            Tocame (procesa 1,5 s)
          </Button>
        </div>
        <Sub>Sobre fondo oscuro y verde</Sub>
        <div className="superficie-oscura flex flex-col gap-3 rounded-tarjeta bg-ok p-4.5 text-blanco">
          <Button variante="light" ancho icono={<MessageCircle aria-hidden />}>
            Mandar remito por WhatsApp
          </Button>
          <Button variante="outline" ancho>
            ¿Dejás otro acá? Escanealo
          </Button>
          <div className="flex justify-center">
            <LinkText href="#botones" tono="claro">
              Terminé, volver al inicio
            </LinkText>
          </div>
        </div>
        <Sub>Links</Sub>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <BackLink href="#botones" />
          <LinkText href="#botones">Ver hoja de vida</LinkText>
          <LinkText href="#botones" tono="accion">
            Mi camión
          </LinkText>
          <LinkTextButton tono="peligro" icono={<Flag aria-hidden />}>
            Reportar un problema
          </LinkTextButton>
        </div>
      </Seccion>

      <Seccion id="tarjetas" titulo="Tarjetas y cifras">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-h2 font-extrabold tracking-titulo">Tus tubos: 269</p>
          <LinkText href="#tarjetas" tono="accion">
            Mi camión
          </LinkText>
        </div>
        <div className="grid grid-cols-2 gap-2.5 min-[22rem]:grid-cols-4">
          <StatTile oscuro cifra="186" etiqueta="En clientes" />
          <StatTile cifra="42" etiqueta="Llenos" />
          <StatTile cifra="17" etiqueta="Vacíos" />
          <StatTile cifra="24" etiqueta="En recarga" />
        </div>
        <Sub>Compu y camión: etiqueta arriba</Sub>
        <Grilla min="12rem">
          <StatTile oscuro orden="arriba" cifra="4" etiqueta="Llenos arriba" detalle="Saliste con 8" />
          <StatTile orden="arriba" cifra="3" etiqueta="Vacíos levantados" detalle="De 2 clientes" />
          <StatTile oscuro orden="arriba" cifra={<Money monto={74480} />} etiqueta="A cobrar en diciembre" />
        </Grilla>
        <Grilla>
          <Card className="flex flex-col gap-2">
            <p className="text-h2 font-extrabold tracking-titulo">Card</p>
            <p className="text-cuerpo text-tinta-media">Radio 20, borde de 1,5 px, fondo tarjeta.</p>
          </Card>
          <CardDark className="flex flex-col gap-2">
            <p className="text-h2 font-extrabold tracking-titulo">CardDark</p>
            <p className="text-cuerpo text-sobre-oscuro-suave">Fondo azul marino de la marca, texto blanco.</p>
          </CardDark>
        </Grilla>
        <CardDark className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-secundario text-sobre-oscuro-suave">Alquiler generado en 2026</span>
          <Money monto={61600} className="text-cifra" />
        </CardDark>
      </Seccion>

      <Seccion id="estados" titulo="Estados y avisos">
        <Sub>StatusBadge (siempre ícono + palabra)</Sub>
        <div className="flex flex-wrap gap-2">
          <StatusBadge estado="ok">Al día</StatusBadge>
          <StatusBadge estado="ok">Pagada</StatusBadge>
          <StatusBadge estado="alerta">Prueba por vencer</StatusBadge>
          <StatusBadge estado="alerta">Parcial</StatusBadge>
          <StatusBadge estado="peligro">Vencida</StatusBadge>
          <StatusBadge estado="peligro">Paga alquiler</StatusBadge>
          <StatusBadge estado="info">En recarga</StatusBadge>
          <StatusBadge estado="info">Facturada</StatusBadge>
          <StatusBadge estado="neutro">A confirmar</StatusBadge>
        </div>
        <Sub>AlertRow</Sub>
        <div className="flex flex-col gap-2.5">
          <AlertRow tono="alerta" titulo="Vencen 2 pruebas hidráulicas" bajada="Antes del 31 de diciembre" href="#estados" />
          <AlertRow tono="peligro" titulo="Te deben $74.480" bajada="3 facturas vencidas · la más vieja del 10/11" href="#estados" />
          <AlertRow tono="ok" titulo="Todo en orden" bajada="No hay avisos para hoy" />
          <AlertRow
            tono="oscura"
            titulo="¿Dónde está este tubo?"
            bajada={
              <>
                <TubeCode>P1120150WP</TubeCode> · CO₂ · sin movimientos hace 140 días. Último lugar: Cervecería Sur.
              </>
            }
          />
        </div>
      </Seccion>

      <Seccion id="taller-claro" titulo="Taller claro">
        <Sub>ScreenHeader</Sub>
        <ScreenHeader volver={{ href: "#taller-claro", texto: "Clientes" }} accion={<LinkText href="#taller-claro">Editar</LinkText>} titulo="Cuenta corriente" />
        <Sub>StatusRow y RowGroup</Sub>
        <RowGroup>
          <StatusRow tono="peligro" icono={<CircleAlert />} titulo="1 prueba vencida" bajada="P1088765WP · no se puede entregar" href="#taller-claro" />
          <StatusRow tono="marca" icono={<Route />} titulo="Recorrido: 3 paradas" bajada="1 hecha · próxima: GLO Industrial" href="#taller-claro" />
          <StatusRow tono="alerta" icono={<TriangleAlert />} titulo="1 prueba por vencer" bajada="P1140210WP · en 17 días" href="#taller-claro" />
          <StatusRow tono="ok" icono={<Banknote />} titulo="Para facturar" bajada="2 clientes · diciembre" extra={<Money monto={29120} tamanio="fila" />} href="#taller-claro" />
        </RowGroup>
        <Sub>StatusText</Sub>
        <div className="flex flex-col gap-1">
          <StatusText tono="ok">Pagada</StatusText>
          <StatusText tono="alerta">Prueba vence en 17 días</StatusText>
          <StatusText tono="peligro">Parcial · debe $20.000</StatusText>
        </div>
        <Sub>StatStrip</Sub>
        <StatStrip
          etiqueta="Tubos por lugar"
          items={[
            { cifra: 4, etiqueta: "Clientes", href: "#taller-claro" },
            { cifra: 3, etiqueta: "Llenos", href: "#taller-claro" },
            { cifra: 2, etiqueta: "Vacíos", href: "#taller-claro" },
            { cifra: 2, etiqueta: "Recarga y prueba", href: "#taller-claro" },
            { cifra: 1, etiqueta: "Camión", href: "#taller-claro" },
          ]}
        />
        <Sub>SummaryTabs</Sub>
        <SummaryTabs
          etiqueta="Resumen de cobros"
          activo="deben"
          items={[
            { valor: "deben", titulo: "Te deben", bajada: "3 clientes", monto: <Money monto={139160} />, href: "#taller-claro" },
            { valor: "facturar", titulo: "Para facturar", monto: <Money monto={29120} />, href: "#taller-claro" },
            { valor: "confirmar", titulo: "A confirmar", monto: "1", href: "#taller-claro" },
          ]}
        />
        <Sub>ProgressSteps y StepChecklist</Sub>
        <ProgressSteps paso={2} total={4} />
        <StepChecklist
          etiqueta="Para cerrar la entrega"
          pasos={[
            { id: "t", titulo: "Tubos (2)", listo: true, accion: <span className="text-secundario font-bold text-ok-texto">Listo</span> },
            { id: "f", titulo: "Firma", listo: false, activo: true },
            { id: "n", titulo: "Nombre de quien recibe", listo: false },
          ]}
        />
        <Sub>ClientAvatar</Sub>
        <div className="flex items-center gap-3">
          <ClientAvatar nombre="Cervecería Sur" />
          <ClientAvatar nombre="GLO Industrial" chico />
        </div>
        <Sub>ActionBar (en la compu, en su lugar)</Sub>
        <div className="relative">
          <ActionBar nota="Falta: firma y nombre" className="static! mx-0! mb-0! rounded-tarjeta border">
            <Button tamanio="L" ancho disabled>
              Guardar remito
            </Button>
          </ActionBar>
        </div>
      </Seccion>

      <Seccion id="filas" titulo="Filas y listas">
        <Sub>Para hoy</Sub>
        <ListGroup>
          <ListRow icono={<Truck />} iconoTono="ok" titulo="Entregar 4 llenos" bajada="3 clientes · ver el recorrido" href="#filas" />
          <ListRow icono={<ArrowRightToLine />} iconoTono="retiro" titulo="Retirar 3 vacíos" bajada="Te avisaron por teléfono" href="#filas" />
          <ListRow
            icono={<FileText />}
            iconoTono="info"
            titulo="Factura 0003-00001245"
            bajada="10/11/2026 · vence 25/11"
            extra={<Money monto={50000} className="text-cuerpo-l" />}
            href="#filas"
          />
        </ListGroup>
        <Sub>Clientes</Sub>
        <ListGroup>
          <ListRow
            icono={<span className="text-secundario font-extrabold">GI</span>}
            titulo="GLO Industrial"
            extra={<span className="text-secundario text-tinta-suave">14 tubos</span>}
            onClick={() => mostrar("Elegiste GLO Industrial")}
            sinChevron
          />
          <ListRow
            icono={<span className="text-secundario font-extrabold">TR</span>}
            iconoTono="retiro"
            titulo="Taller Ruta 3"
            extra={<span className="text-secundario text-tinta-suave">4 tubos</span>}
            onClick={() => mostrar("Elegiste Taller Ruta 3")}
            sinChevron
          />
          <ListRow icono={<Plus />} iconoTono="accion" titulo={<span className="text-accion">Cliente nuevo</span>} href="#filas" sinChevron />
        </ListGroup>
      </Seccion>

      <Seccion id="tubo" titulo="Tubo">
        <CardDark className="flex items-center gap-4">
          <TuboDibujo className="h-24" />
          <div className="flex min-w-0 flex-col gap-1.5">
            <TubeCode className="text-h2">P1130291WP</TubeCode>
            <p className="text-cuerpo">Nitrógeno · 6 m³</p>
            <StatusBadge estado="ok" solido>
              Lleno, en tu galpón
            </StatusBadge>
            <p className="text-secundario text-sobre-oscuro-suave">Prueba hidráulica al día hasta mar. 2028</p>
          </div>
        </CardDark>
        <Card className="flex flex-col gap-4">
          <p className="text-cuerpo-l font-bold">Dónde está en la ronda</p>
          <RondaSteps actual="cliente" />
          <p className="text-cuerpo">
            En <b>Herrería López</b> desde hoy (0 días).
          </p>
        </Card>
        <CardDark className="flex flex-wrap items-center gap-4">
          <PhStamp vence={dia("2028-03-15")} />
          <div className="flex min-w-[12rem] flex-1 flex-col gap-2">
            <p className="text-cuerpo-l font-bold">Prueba hidráulica</p>
            <p className="text-secundario text-sobre-oscuro-suave">Última: marzo 2023 · Vence: marzo 2028</p>
            <PlazoBar ultima={dia("2023-03-15")} vence={dia("2028-03-15")} hoy={HOY} />
            <p className="text-minimo text-sobre-oscuro-suave">Te avisamos 60 días antes</p>
          </div>
        </CardDark>
        <Grilla min="14rem">
          <CardDark className="flex flex-col gap-2">
            <p className="text-secundario">Por vencer (en 20 días)</p>
            <PlazoBar ultima={dia("2021-12-30")} vence={dia("2026-12-30")} hoy={HOY} />
          </CardDark>
          <CardDark className="flex flex-col gap-2">
            <p className="text-secundario">Vencida</p>
            <PlazoBar ultima={dia("2021-11-01")} vence={dia("2026-11-01")} hoy={HOY} />
          </CardDark>
        </Grilla>
        <Sub>Todo lo que le pasó</Sub>
        <Timeline items={TIMELINE} />
      </Seccion>

      <Seccion id="alquiler" titulo="Alquiler">
        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-h2 font-extrabold tracking-titulo">Tiene 4 tubos</p>
              <p className="text-secundario text-tinta-suave">Paga alquiler · $22.680 cada 30 días cumplidos</p>
            </div>
            <LinkText href="#alquiler" tono="accion">
              Cambiar
            </LinkText>
          </div>
          <SegmentedTabs
            etiqueta="Filtrar tubos"
            valor={pestania}
            onCambio={setPestania}
            opciones={[
              { valor: "todos", texto: "Todos" },
              { valor: "semana", texto: "Se cumple esta semana" },
            ]}
          />
          {[
            { codigo: "P1110087WP", gas: "Mix20 · 6 m³", entrega: dia("2026-10-15") },
            { codigo: "P1130110WP", gas: "Oxígeno · 6 m³", entrega: dia("2026-11-01") },
            { codigo: "P1140205WP", gas: "Nitrógeno · 6 m³", entrega: dia("2026-11-20") },
            { codigo: "P1120063WP", gas: "Oxígeno · 6 m³", entrega: dia("2026-12-05") },
          ].map((t) => (
            <div key={t.codigo} className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="text-cuerpo">
                  <TubeCode className="text-cuerpo-l">{t.codigo}</TubeCode>{" "}
                  <span className="text-secundario text-tinta-suave">{t.gas}</span>
                </p>
              </div>
              <DaysBar entrega={t.entrega} hoy={HOY} />
            </div>
          ))}
        </Card>
        <Card className="flex flex-col gap-1">
          <p className="text-secundario text-tinta-suave">No paga alquiler · solo acarreo</p>
          <p className="text-cuerpo">
            <TubeCode>P1100019WP</TubeCode> · Hace 12 días
          </p>
          <p className="text-cuerpo font-bold text-peligro-texto">
            <TubeCode>P1120150WP</TubeCode> · Hace 70 días
          </p>
        </Card>
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-cuerpo">
          <span>
            Monto: <Money monto={22680} />
          </span>
          <span>
            Con centavos: <Money monto={1234.5} />
          </span>
          <span>
            Fecha: <DateText fecha={HOY} />
          </span>
          <span>
            Relativa: <DateText fecha={HOY} relativa ahora={HOY} />
          </span>
          <span>
            Hace días: <DateText fecha={dia("2026-12-07")} relativa ahora={HOY} />
          </span>
        </div>
      </Seccion>

      <Seccion id="entradas" titulo="Entradas">
        <SegmentedTabs
          etiqueta="Secciones del cliente"
          valor={pestaniaCliente}
          onCambio={setPestaniaCliente}
          opciones={[
            { valor: "tubos", texto: "Tubos" },
            { valor: "cuenta", texto: "Cuenta corriente" },
          ]}
        />
        <SearchInput etiqueta="Buscar cliente" placeholder="Escribí el nombre" />
        <Grilla>
          <Card className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <p className="text-display font-extrabold tracking-titulo">Hola, Rubén.</p>
              <p className="text-cuerpo text-tinta-media">Poné tu clave de 4 números.</p>
            </div>
            <PinDots cantidad={pin.length} />
            <NumberKeypad
              onDigito={(d) => {
                const nuevo = (pin + d).slice(0, 4);
                setPin(nuevo);
                if (nuevo.length === 4) mostrar(`Clave de prueba: ${nuevo}`);
              }}
              onBorrar={() => setPin((p) => p.slice(0, -1))}
            />
            {pin.length === 4 && (
              <Button tamanio="L" ancho onClick={() => setPin("")}>
                Entrar
              </Button>
            )}
          </Card>
        </Grilla>
      </Seccion>

      <Seccion id="firma" titulo="Firma y archivos">
        <SignaturePad ref={firmaRef} onCambio={setFirmado} />
        <Button
          variante="dark"
          disabled={!firmado}
          onClick={() => mostrar(firmaRef.current?.aPng() ? "Firma lista para guardar" : "Falta la firma")}
        >
          Probar firma
        </Button>
        <Grilla>
          <FileUpload etiqueta="Foto del comprobante" onArchivo={(a) => a && mostrar(`Elegiste ${a.name}`)} />
          <FileUpload etiqueta="Archivo de la factura" modo="factura" onArchivo={() => undefined} />
        </Grilla>
      </Seccion>

      <Seccion id="superpuestos" titulo="Hojas, diálogos y toasts">
        <div className="flex flex-wrap gap-3">
          <Button variante="outline" icono={<Phone aria-hidden />} onClick={() => setHoja(true)}>
            Abrir BottomSheet
          </Button>
          <Button variante="outline" onClick={() => setConfirmar(true)}>
            Abrir ConfirmDialog
          </Button>
          <Button variante="outline" icono={<Download aria-hidden />} onClick={() => mostrar("Remito 000318 guardado en PDF")}>
            Mostrar toast
          </Button>
        </div>
        <BottomSheet abierto={hoja} onCerrar={() => setHoja(false)} titulo="Cargá el teléfono de Herrería López">
          <p className="text-cuerpo text-tinta-media">Así le podés mandar el remito por WhatsApp.</p>
          <label className="flex flex-col gap-1.5">
            <span className="text-cuerpo font-bold">Teléfono</span>
            <input
              type="tel"
              inputMode="tel"
              placeholder="11 2345 6789"
              className="h-14 rounded-boton-m border-[1.5px] border-tinta bg-tarjeta px-4 text-cuerpo-l"
            />
          </label>
          <Button
            tamanio="L"
            ancho
            onClick={() => {
              setHoja(false);
              mostrar("Teléfono guardado");
            }}
          >
            Guardar teléfono
          </Button>
        </BottomSheet>
        <ConfirmDialog
          abierto={confirmar}
          titulo="¿Dar de baja el P1130291WP?"
          mensaje="El tubo deja de aparecer en tus listas. Su historial queda guardado."
          textoConfirmar="Dar de baja"
          pedirMotivo
          onCancelar={() => setConfirmar(false)}
          onConfirmar={(motivo) => {
            setConfirmar(false);
            mostrar(`Dado de baja: ${motivo}`);
          }}
        />
      </Seccion>

      <Seccion id="carga" titulo="Vacío y carga">
        <EmptyState
          icono={<FileText />}
          titulo="Todavía no cargaste facturas de este cliente"
          bajada="Subí el PDF o una foto de la factura del Facturador Móvil."
          accion={<Button icono={<Plus aria-hidden />}>Cargar factura</Button>}
        />
        <EmptyState icono={<ShieldCheck />} titulo="Todo en orden" bajada="No hay avisos para hoy." />
        <SkeletonLista filas={3} />
        <div className="grid grid-cols-4 gap-2.5">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-20 rounded-boton-m" />
          ))}
        </div>
      </Seccion>

      <Seccion id="mapa" titulo="Mapa">
        <p className="text-secundario text-tinta-suave">
          Color y forma = alquiler (círculo verde sin alquiler, cuadrado azul paga alquiler); anillo y “!” = prueba por vencer (ámbar) o vencida (rojo).
        </p>
        <MapView
          className="h-80 w-full overflow-hidden rounded-tarjeta bg-mapa"
          centro={{ lat: -34.4587, lng: -58.9142 }}
          zoom={14}
          lineaRecorrido
          puntos={[
            { id: "p1", lat: -34.4535, lng: -58.9205, forma: "cuadrado", numero: 1, etiqueta: "GLO Industrial" },
            { id: "p2", lat: -34.4572, lng: -58.9128, forma: "circulo", numero: 2, prueba: "por_vencer", etiqueta: "Herrería López" },
            { id: "p3", lat: -34.4614, lng: -58.9061, forma: "circulo", numero: 3, hecha: true, etiqueta: "Taller Ruta 3" },
            { id: "c1", lat: -34.4628, lng: -58.9199, forma: "circulo", etiqueta: "Cliente sin alquiler" },
            { id: "c2", lat: -34.4551, lng: -58.9035, forma: "cuadrado", etiqueta: "Cervecería Sur" },
            { id: "c3", lat: -34.4649, lng: -58.9112, forma: "cuadrado", prueba: "vencida", etiqueta: "Prueba vencida" },
          ]}
          onPunto={(id) => mostrar(`Tocaste el punto ${id}`)}
        />
        <Sub>Mini mapa fijo con tu ubicación</Sub>
        <MapView
          className="h-44 w-full overflow-hidden rounded-tarjeta bg-mapa"
          centro={{ lat: -34.4572, lng: -58.9128 }}
          zoom={17}
          estatico
          precisionM={12}
          puntos={[{ id: "yo", lat: -34.4572, lng: -58.9128, forma: "yo", etiqueta: "Estás acá" }]}
        />
        <div className="flex">
          <Button variante="dark" icono={<RefreshCw aria-hidden />} onClick={() => mostrar("Ubicación guardada · precisión 12 m")}>
            Actualizar ubicación
          </Button>
        </div>
      </Seccion>

      <Seccion id="error" titulo="Pantalla de error">
        <p className="text-secundario text-tinta-suave">Rompe esta pantalla a propósito para ver la red de seguridad (app/error.tsx).</p>
        <RomperPantalla />
      </Seccion>
    </div>
  );
}

/** Tira un error al renderizar: lo agarra app/error.tsx y muestra "Algo no anduvo" (Tarea 1). */
function RomperPantalla() {
  const [romper, setRomper] = useState(false);
  if (romper) throw new Error("Error de prueba del catálogo");
  return (
    <div className="flex">
      <Button variante="outline" onClick={() => setRomper(true)}>
        Probar la pantalla de error
      </Button>
    </div>
  );
}
