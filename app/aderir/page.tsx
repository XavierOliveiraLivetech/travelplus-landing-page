import type { Metadata } from "next";
import { AderirContent } from "./AderirContent";
import { PLANOS } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "Aderir ao TravelPlus",
  description: "Subscreve o TravelPlus ou pede contacto comercial para o plano Enterprise.",
};

export default function AderirPage() {
  // ?plano= is read in the browser (AderirContent) so the page can be exported statically.
  return (
    // No page slide (test): the View Transition snapshot covers the whole (very
    // tall) page, suspected of making navigation take seconds on iPhone Safari.
    <AderirContent planos={PLANOS} />
  );
}
