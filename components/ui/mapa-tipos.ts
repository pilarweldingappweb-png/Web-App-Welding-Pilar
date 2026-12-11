export type FormaPunto = "circulo" | "cuadrado" | "rombo" | "parada" | "yo";

export type PuntoMapa = {
  id: string;
  lat: number;
  lng: number;
  forma: FormaPunto;
  /** Texto accesible del punto (nombre del cliente). */
  etiqueta: string;
  /** Número de parada, solo para `forma: "parada"`. */
  numero?: number;
};

export type MapViewProps = {
  centro: { lat: number; lng: number };
  zoom?: number;
  puntos?: PuntoMapa[];
  /** Une las paradas con línea punteada, en el orden dado (recorrido). */
  lineaRecorrido?: boolean;
  /** Precisión del GPS en metros para dibujar el círculo alrededor de `forma: "yo"`. */
  precisionM?: number;
  onPunto?: (id: string) => void;
  /** Mapa fijo, sin arrastrar ni zoom (mini mapa de "¿Dónde lo dejás?"). */
  estatico?: boolean;
  className?: string;
};
