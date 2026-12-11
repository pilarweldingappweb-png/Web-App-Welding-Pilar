import type { Metadata } from "next";
import { BackLink } from "@/components/ui/LinkText";
import { FormTanda } from "./FormTanda";

export const metadata: Metadata = { title: "Tanda nueva" };

export default function PaginaTandaNueva() {
  return (
    <>
      <BackLink href="/tandas" texto="Tandas" />
      <h1 className="text-display compu:text-h1-compu">Tanda nueva</h1>
      <FormTanda />
    </>
  );
}
