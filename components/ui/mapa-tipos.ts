/**
 * Forma (y color) del pin: dice el alquiler (Tarea 2).
 * - `circulo`: sin alquiler, verde. `cuadrado`: paga alquiler, azul de marca.
 * - `neutro`: cuando no se sabe o no corresponde mostrarlo (empleado, sugeridos).
 * - `yo`: la ubicación del celu.
 */
export type FormaPunto = "circulo" | "cuadrado" | "neutro" | "yo";

/** Prueba hidráulica: se marca aparte con anillo y "!", sin cambiar forma ni color. */
export type PruebaPunto = "por_vencer" | "vencida" | null;

export type PuntoMapa = {
  id: string;
  lat: number;
  lng: number;
  forma: FormaPunto;
  prueba?: PruebaPunto;
  /** Texto accesible del punto (nombre del cliente). */
  etiqueta: string;
  /** Número de parada del recorrido: va adentro del pin. */
  numero?: number;
  /** Parada ya hecha: pin gris. */
  hecha?: boolean;
};

export type MapViewProps = {
  centro: { lat: number; lng: number };
  zoom?: number;
  puntos?: PuntoMapa[];
  /** Pin elegido: más grande, con borde de 3 px, y el mapa se centra en él. */
  seleccionado?: string | null;
  /** Arranca mostrando todos los puntos y suma el botón "Ver todos". */
  verTodos?: boolean;
  /** Une las paradas numeradas en el orden dado (recorrido): camino en auto por las calles o, si no se puede, línea punteada. */
  lineaRecorrido?: boolean;
  /** Estado del camino en auto: null sin camino (menos de 2 paradas), cargando, sin_ruta (servicio caído) o distancia y tiempo. */
  onRuta?: (r: null | "cargando" | "sin_ruta" | { metros: number; segundos: number }) => void;
  /** Precisión del GPS en metros para dibujar el círculo alrededor de `forma: "yo"`. */
  precisionM?: number;
  onPunto?: (id: string) => void;
  /** Tocar el mapa (no un pin): por ejemplo, para poner la ubicación de un cliente a mano. */
  onMapa?: (pos: { lat: number; lng: number }) => void;
  /** Mapa fijo, sin arrastrar ni zoom (mini mapa de "¿Dónde lo dejás?"). */
  estatico?: boolean;
  className?: string;
};
