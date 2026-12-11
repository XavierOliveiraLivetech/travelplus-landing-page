import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DORES } from "@/lib/site-data";
import { DorContent } from "./DorContent";

// One static page per dor; any other slug is a 404 (works with the static export).
export const dynamicParams = false;

export function generateStaticParams() {
  return DORES.map((dor) => ({ slug: dor.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const dor = DORES.find((d) => d.slug === slug);
  if (!dor) return {};
  return {
    title: dor.title,
    description: dor.summary,
  };
}

export default async function DorPage({ params }: Props) {
  const { slug } = await params;
  const dor = DORES.find((d) => d.slug === slug);
  if (!dor) notFound();

  return (
    // No page slide (test): the View Transition snapshot covers the whole (very
    // tall) page, suspected of making navigation take seconds on iPhone Safari.
    <DorContent dor={dor} />
  );
}
