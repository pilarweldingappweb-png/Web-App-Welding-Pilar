import type { Metadata } from "next";
import { CargarCamion } from "./CargarCamion";

export const metadata: Metadata = { title: "Cargar al camión" };

export default function PaginaCargarCamion() {
  return <CargarCamion />;
}
