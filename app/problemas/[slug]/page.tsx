import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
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
    // Like /aderir: comes in from the right, goes back out to the right.
    <ViewTransition enter="page-slide-from-right" exit="page-slide-to-right" default="none">
      <DorContent dor={dor} />
    </ViewTransition>
  );
}
