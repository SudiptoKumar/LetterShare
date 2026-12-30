import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getLetterById } from "@/lib/store";
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const letter = await getLetterById(id).catch(() => null);
  const pub = letter && letter.visibility === "public" && letter.status === "published";
  const title = pub ? (letter.subject || "একটি চিঠি") : "Letter Share";
  const description = pub ? letter.body.slice(0, 150) : "কিছু কথা চিঠিতেই সুন্দর।";
  return {
    title, description,
    alternates: { canonical: `/letters/${id}` },
    openGraph: { title, description, type: "article", url: `/letters/${id}`, images: [`/letters/${id}/opengraph-image`] },
    twitter: { card: "summary_large_image", title, description, images: [`/letters/${id}/twitter-image`] },
  };
}
export default function Layout({ children }: { children: ReactNode }) { return children; }
